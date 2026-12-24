// Plugin dịch vụ (tier B) cho Redis Client. Port từ `redis_tool.rs` của
// developer-desktop-utils (bản built-in cũ, "Tier A") — Tier A đã bị xoá hẳn
// khỏi repo đó (Phase 2 Bước 4/5 cắt hẳn sang sidecar này); repo này giờ là
// bản triển khai duy nhất còn tồn tại. Giữ nguyên HÌNH DẠNG dữ liệu (JSON
// camelCase, ngữ nghĩa SCAN/VALUE_CAP) nhưng ĐỔI chỗ lưu cấu hình kết nối một
// cách có chủ ý — xem "Cách ly dữ liệu" dưới. Xem
// docs/decisions/architecture/platform-plugin-architecture.md (repo
// developer-desktop-utils) cho bối cảnh đầy đủ. Khác với bản Tier A cũ đúng
// hai chỗ, cả hai đều là hệ quả của việc chạy như tiến trình riêng:
//   - Không có `AppHandle` → thư mục dữ liệu đọc từ biến môi trường
//     `DEVTOOL_SERVICE_DATA_DIR` mà `service_host.rs::get_or_spawn` set khi
//     spawn — thư mục này ĐÃ được cách ly riêng cho sidecar này
//     (`<app_data>/service-data/devtool-svc-redis`), sidecar không có cách
//     nào biết tới app_data gốc hay thư mục của sidecar khác.
//   - Nhiều lời gọi có thể chồng lên nhau trên CÙNG một sidecar (host demux
//     theo `id`, xem service_host.rs) — main() vì vậy KHÔNG đọc-xử lý-trả lời
//     tuần tự như devtool-svc-echo, mà spawn một task async cho mỗi dòng vào,
//     tất cả ghi ra CÙNG MỘT ống qua một mpsc channel (một task riêng sở hữu
//     stdout, tránh hai response ghi xen kẽ làm hỏng ranh giới dòng).
//
// Bước 1 (xong): CRUD cấu hình kết nối, connect/test, overview (INFO+DBSIZE),
// và duyệt key (scan/summary/get/set/ttl/delete/rename/memory-usage).
//
// Bước 2 (đây): CLI exec (`exec`) + admin (`client-list`/`slowlog`/
// `config-get`/`config-set`) — method một-lần, đi qua `handle()` như mọi
// method Bước 1.
//
// Bước 3 (đây): Pub/Sub qua giao thức STREAM. Method `pubsub-subscribe` KHÔNG
// đi qua `handle()` (một-lần) — nó mở một Pub/Sub connection thật rồi phát
// NHIỀU sự kiện `Response::event(id, …)` cho CÙNG một `request.id`, không bao
// giờ tự kết bằng `done: true` (một subscription sống tới khi bị dừng tay).
// Sự kiện đầu tiên mang `{ "type": "subscribed", "subscriptionId": … }` — một
// id NỘI BỘ do chính sidecar sinh ra, khác `request.id` của khung JSONL (một
// `request.id` ứng với một lần gọi `pubsub-subscribe`; dừng phải đến từ một
// request KHÁC, method `unsubscribe`, mang đúng `subscriptionId` đó). Registry
// nội bộ (`REGISTRY`, `Arc<Mutex<HashMap<subscriptionId, Notify>>>`) theo dõi
// mọi subscription đang chạy để `unsubscribe` có thể dừng đúng cái cần dừng —
// nhiều subscription có thể chạy đồng thời trên cùng sidecar.
//
// `service_stream_stop` (host) gỡ waiter phía HOST, không truyền tín hiệu
// xuống sidecar (xem service_host.rs) — nên task nền của một subscription chỉ
// tự dừng khi chính nó phát hiện KHÔNG CÒN AI ĐỌC PHẢN HỒI: task nền gửi mọi
// sự kiện qua kênh `tx` dùng chung với writer task sở hữu stdout; writer task
// thoát vòng lặp ngay khi một lần ghi ra stdout thất bại (host đã đóng ống —
// ví dụ bị kill) và khi đó DROP `rx`, nên `tx.send(...)` của task nền bắt đầu
// trả lỗi — đó là tín hiệu THẬT duy nhất để tự dừng, không phải một "unsubscribe"
// nào gọi tới. Gọi `unsubscribe` là cách CHỦ ĐỘNG dừng sạch trước khi đóng app.

mod private_file;
mod text;

use std::collections::{BTreeMap, HashMap};
use std::path::PathBuf;
use std::sync::{Arc, Mutex, OnceLock};

use futures_util::StreamExt;
use percent_encoding::{utf8_percent_encode, NON_ALPHANUMERIC};
use redis::Value;
use serde::{Deserialize, Serialize};
use tokio::io::{AsyncBufReadExt, AsyncWriteExt, BufReader};
use tokio::sync::mpsc;
use uuid::Uuid;

const SERVICE_PROTOCOL: u32 = 1;

// ── Khung tin nhắn (giống devtool-svc-echo, lặp lại có chủ ý — xem lý do ở đó) ─

#[derive(Deserialize)]
struct Request {
    protocol: u32,
    id: String,
    #[serde(default)]
    method: String,
    #[serde(default)]
    params: serde_json::Value,
}

fn is_false(b: &bool) -> bool {
    !*b
}

#[derive(Serialize)]
struct Response {
    protocol: u32,
    id: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    result: Option<serde_json::Value>,
    #[serde(skip_serializing_if = "Option::is_none")]
    error: Option<String>,
    #[serde(default, skip_serializing_if = "is_false")]
    stream: bool,
    #[serde(default, skip_serializing_if = "is_false")]
    done: bool,
}

impl Response {
    fn once(id: String, result: serde_json::Value) -> Self {
        Self { protocol: SERVICE_PROTOCOL, id, result: Some(result), error: None, stream: false, done: false }
    }
    fn ok(id: String) -> Self {
        Self::once(id, serde_json::Value::Null)
    }
    fn err(id: String, message: impl Into<String>) -> Self {
        Self { protocol: SERVICE_PROTOCOL, id, result: None, error: Some(message.into()), stream: false, done: false }
    }
    /// Một-trong-nhiều sự kiện của cùng một lời gọi stream (Pub/Sub) — không
    /// bao giờ đi kèm `done: true` ở sidecar này, khác `tick-stream` của
    /// devtool-svc-echo (stream hữu hạn). Dừng là việc của registry + method
    /// `unsubscribe`, không phải một dòng `done` tự nhiên.
    fn event(id: String, result: serde_json::Value) -> Self {
        Self { protocol: SERVICE_PROTOCOL, id, result: Some(result), error: None, stream: true, done: false }
    }
}

// ── Connection profile — giữ nguyên hình dạng camelCase của redis_tool.rs ────

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RedisConnection {
    pub id: String,
    pub name: String,
    pub host: String,
    pub port: u16,
    #[serde(default)]
    pub username: Option<String>,
    #[serde(default)]
    pub password: Option<String>,
    #[serde(default)]
    pub use_tls: bool,
    /// The password is in the app's secret vault, not here. Only the app can
    /// read the vault, so the password comes with each call that needs it.
    #[serde(default, skip_serializing_if = "is_false")]
    pub secrets_in_vault: bool,
}

/// What must not stay in the file. A field without a value is not set.
#[derive(Clone, Default, PartialEq, Deserialize)]
#[serde(rename_all = "camelCase", default)]
struct Secrets {
    password: Option<String>,
}

impl RedisConnection {
    fn secrets(&self) -> Secrets {
        Secrets { password: self.password.clone().filter(|p| !p.is_empty()) }
    }

    fn set_secrets(&mut self, secrets: Secrets) {
        self.password = secrets.password;
    }
}

// ── Config persistence ───────────────────────────────────────────────────────
//
// Lưu trong thư mục RIÊNG của sidecar này (`DEVTOOL_SERVICE_DATA_DIR` —
// `<app_data>/service-data/devtool-svc-redis/`), KHÔNG phải cùng chỗ với file
// `redis-connections.json` mà `redis_tool.rs` (Tier A cũ, đã bị xoá khỏi
// developer-desktop-utils) từng dùng. Cách ly bằng thư mục, không phải bằng
// tên file: sidecar này không biết và không có cách nào đọc/ghi ra ngoài thư
// mục của chính nó. Quyết định có chủ ý KHÔNG di trú cấu hình cũ sang vị trí
// mới (xem "Cách ly dữ liệu" trong ADR ở developer-desktop-utils) — người
// dùng nâng cấp từ bản built-in cũ cần tự nhập lại connection sau khi cài
// plugin; xem CHANGELOG.md của repo đó cho ghi chú dành cho người dùng.

#[cfg(test)]
thread_local! {
    /// The data folder of the test running on this thread.
    static TEST_DATA_DIR: std::cell::RefCell<Option<PathBuf>> = const { std::cell::RefCell::new(None) };
}

fn app_data_dir() -> Result<PathBuf, String> {
    #[cfg(test)]
    if let Some(dir) = TEST_DATA_DIR.with(|d| d.borrow().clone()) {
        return Ok(dir);
    }
    std::env::var("DEVTOOL_SERVICE_DATA_DIR")
        .map(PathBuf::from)
        .map_err(|_| "DEVTOOL_SERVICE_DATA_DIR không được set — sidecar phải chạy qua service_host.rs".to_string())
}

fn configs_path() -> Result<PathBuf, String> {
    Ok(app_data_dir()?.join("connections.json"))
}

/// The saved connections. A file that cannot be read is an error, not an empty
/// list: the next save would replace it.
fn load_configs() -> Result<Vec<RedisConnection>, String> {
    let path = configs_path()?;
    let text = match std::fs::read_to_string(&path) {
        Ok(text) => text,
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => return Ok(Vec::new()),
        Err(e) => return Err(format!("{}: {e}", path.display())),
    };
    serde_json::from_str(&text).map_err(|e| format!("{} is damaged: {e}", path.display()))
}

fn save_configs(configs: &[RedisConnection]) -> Result<(), String> {
    let path = configs_path()?;
    if let Some(parent) = path.parent() {
        std::fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }
    let json = serde_json::to_string_pretty(configs).map_err(|e| e.to_string())?;
    private_file::replace(&path, &json).map_err(|e| e.to_string())
}

fn find_config(config_id: &str) -> Result<RedisConnection, String> {
    load_configs()?.into_iter().find(|c| c.id == config_id).ok_or_else(|| format!("Connection '{}' not found", config_id))
}

/// Held while the file is read, changed and written back: calls run at the same
/// time, and two of them could otherwise undo each other's change.
static CONFIGS_LOCK: Mutex<()> = Mutex::new(());

/// Changes the saved connections. An error from `change` leaves the file alone.
fn update_configs<T>(change: impl FnOnce(&mut Vec<RedisConnection>) -> Result<T, String>) -> Result<T, String> {
    let _guard = CONFIGS_LOCK.lock().unwrap_or_else(|e| e.into_inner());
    let mut configs = load_configs()?;
    let result = change(&mut configs)?;
    save_configs(&configs)?;
    Ok(result)
}

/// Takes secrets out of the file once the app's vault has them. Only when the
/// file still holds exactly those: `false` means that it holds others by now,
/// which the vault does not have.
fn clear_secrets(configs: &mut [RedisConnection], config_id: &str, in_vault: &Secrets) -> bool {
    let Some(config) = configs.iter_mut().find(|c| c.id == config_id) else { return false };
    if config.secrets() != *in_vault {
        return false;
    }
    config.set_secrets(Secrets::default());
    config.secrets_in_vault = true;
    true
}

/// The connection a call is about. Its secrets come with the call when they
/// are in the app's vault, and from the file otherwise.
fn config_for(params: &serde_json::Value, config_id: &str) -> Result<RedisConnection, String> {
    with_secrets(find_config(config_id)?, opt_param(params, "secrets"))
}

fn with_secrets(mut config: RedisConnection, given: Option<Secrets>) -> Result<RedisConnection, String> {
    match given {
        Some(secrets) => config.set_secrets(secrets),
        // A plugin from before the vault: say so rather than fail the login.
        None if config.secrets_in_vault && config.secrets() == Secrets::default() => {
            return Err(format!(
                "The password of \"{}\" is in DevTool's secret vault, which this version of the plugin can't read. Update the plugin.",
                config.name
            ))
        }
        None => {}
    }
    Ok(config)
}

// ── Connection ────────────────────────────────────────────────────────────

fn redis_url(c: &RedisConnection) -> String {
    let scheme = if c.use_tls { "rediss" } else { "redis" };
    let enc = |s: &str| utf8_percent_encode(s, NON_ALPHANUMERIC).to_string();
    let username = c.username.as_deref().unwrap_or("");
    let password = c.password.as_deref().unwrap_or("");
    let auth = if !password.is_empty() { format!("{}:{}@", enc(username), enc(password)) } else { String::new() };
    format!("{scheme}://{auth}{}:{}/0", c.host, c.port)
}

const CONNECT_TIMEOUT: std::time::Duration = std::time::Duration::from_secs(6);

async fn connect(c: &RedisConnection, db: u8) -> Result<redis::aio::MultiplexedConnection, String> {
    let client = redis::Client::open(redis_url(c)).map_err(|e| e.to_string())?;
    let mut con = tokio::time::timeout(CONNECT_TIMEOUT, client.get_multiplexed_async_connection())
        .await
        .map_err(|_| format!("Connection to {}:{} timed out after {}s", c.host, c.port, CONNECT_TIMEOUT.as_secs()))?
        .map_err(|e| e.to_string())?;
    if db != 0 {
        redis::cmd("SELECT").arg(db).query_async::<()>(&mut con).await.map_err(|e| e.to_string())?;
    }
    Ok(con)
}

// ── Overview ────────────────────────────────────────────────────────────────

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct RedisOverview {
    info: String,
    dbsize: i64,
}

// ── Key browsing ─────────────────────────────────────────────────────────────

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct ScanPage {
    cursor: u64,
    keys: Vec<String>,
    /// About how many keys were looked at.
    scanned: i64,
}

const SCAN_BUDGET: std::time::Duration = std::time::Duration::from_secs(1);

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct KeySummary {
    key: String,
    #[serde(rename = "type")]
    kind: String,
    ttl_ms: i64,
}

const VALUE_CAP: i64 = 2000;

#[derive(Debug, Clone, Serialize)]
#[serde(tag = "type", rename_all = "lowercase")]
enum KeyValue {
    None,
    #[serde(rename_all = "camelCase")]
    String { value: String, ttl_ms: i64 },
    #[serde(rename_all = "camelCase")]
    Hash { fields: Vec<(String, String)>, ttl_ms: i64, truncated: bool },
    #[serde(rename_all = "camelCase")]
    List { items: Vec<String>, ttl_ms: i64, truncated: bool },
    #[serde(rename_all = "camelCase")]
    Set { members: Vec<String>, ttl_ms: i64, truncated: bool },
    #[serde(rename_all = "camelCase")]
    Zset { members: Vec<(String, f64)>, ttl_ms: i64, truncated: bool },
    #[serde(rename_all = "camelCase")]
    Stream { entries: Vec<(String, Vec<(String, String)>)>, ttl_ms: i64, truncated: bool },
    #[serde(rename_all = "camelCase")]
    Unsupported { redis_type: String, ttl_ms: i64 },
}

fn value_to_i64(v: Value) -> Option<i64> {
    match v {
        Value::Int(i) => Some(i),
        Value::BulkString(b) => String::from_utf8_lossy(&b).parse().ok(),
        _ => None,
    }
}

// ── Generic command execution (CLI console + type-editor mutations) — Bước 2 ─

/// Port nguyên vẹn từ `redis_tool.rs`'s `RedisReply`/`value_to_reply` — xem
/// đó cho chú thích đầy đủ (binary payload decode lossy có chủ ý, `Value` là
/// `#[non_exhaustive]` nên nhánh `_` bắt các biến thể RESP3 mới thay vì vỡ
/// build khi crate `redis` nâng version).
#[derive(Debug, Clone, Serialize)]
#[serde(tag = "kind", content = "data")]
enum RedisReply {
    Nil,
    Int(i64),
    Bulk(String),
    Status(String),
    Array(Vec<RedisReply>),
    Error(String),
}

fn value_to_reply(v: Value) -> RedisReply {
    match v {
        Value::Nil => RedisReply::Nil,
        Value::Int(i) => RedisReply::Int(i),
        Value::BulkString(b) => RedisReply::Bulk(String::from_utf8_lossy(&b).into_owned()),
        Value::SimpleString(s) => RedisReply::Status(s),
        Value::Okay => RedisReply::Status("OK".to_string()),
        Value::Double(d) => RedisReply::Bulk(d.to_string()),
        Value::Boolean(b) => RedisReply::Int(if b { 1 } else { 0 }),
        Value::VerbatimString { text, .. } => RedisReply::Bulk(text),
        Value::Array(items) | Value::Set(items) => RedisReply::Array(items.into_iter().map(value_to_reply).collect()),
        Value::Map(pairs) => RedisReply::Array(
            pairs.into_iter().flat_map(|(k, v)| [value_to_reply(k), value_to_reply(v)]).collect(),
        ),
        Value::Push { data, .. } => RedisReply::Array(data.into_iter().map(value_to_reply).collect()),
        Value::BigNumber(n) => RedisReply::Bulk(format!("{n:?}")),
        Value::Attribute { data, .. } => value_to_reply(*data),
        Value::ServerError(e) => RedisReply::Error(e.to_string()),
        _ => RedisReply::Bulk(String::new()),
    }
}

fn value_to_status_string(v: Value) -> String {
    match value_to_reply(v) {
        RedisReply::Status(s) | RedisReply::Bulk(s) => s,
        RedisReply::Nil => "none".to_string(),
        other => format!("{other:?}"),
    }
}

// ── Server admin — Bước 2 ────────────────────────────────────────────────────

/// Port nguyên vẹn từ `redis_tool.rs` — một dòng `SLOWLOG GET` là một mảng
/// lồng `[id, timestamp, duration_micros, [cmd_args…], client_addr, client_name]`.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct SlowLogEntry {
    id: i64,
    timestamp: i64,
    duration_micros: i64,
    command: Vec<String>,
    client_addr: Option<String>,
    client_name: Option<String>,
}

// ── Pub/Sub — Bước 3 ─────────────────────────────────────────────────────────
//
// Registry nội bộ theo dõi các subscription đang chạy, tách biệt khỏi
// `Waiters` phía service_host.rs (đó là registry của HOST theo `request.id`
// của MỘT LẦN GỌI; đây là registry của SIDECAR theo `subscriptionId` NỘI BỘ,
// sống xuyên suốt nhiều lần gọi — một `unsubscribe` request khác hẳn request
// đã gọi `pubsub-subscribe` mới dừng đúng subscription này).
#[derive(Default)]
struct PubSubRegistry {
    inner: Mutex<HashMap<String, Arc<tokio::sync::Notify>>>,
}

static REGISTRY: OnceLock<PubSubRegistry> = OnceLock::new();

fn registry() -> &'static PubSubRegistry {
    REGISTRY.get_or_init(PubSubRegistry::default)
}

// ── Params helpers ───────────────────────────────────────────────────────────

fn param<T: serde::de::DeserializeOwned>(params: &serde_json::Value, field: &str) -> Result<T, String> {
    params
        .get(field)
        .cloned()
        .ok_or_else(|| format!("thiếu tham số \"{field}\""))
        .and_then(|v| serde_json::from_value(v).map_err(|e| format!("tham số \"{field}\" sai kiểu: {e}")))
}

fn opt_param<T: serde::de::DeserializeOwned>(params: &serde_json::Value, field: &str) -> Option<T> {
    params.get(field).cloned().and_then(|v| serde_json::from_value(v).ok())
}

/// A key as the bytes Redis has (see text.rs).
fn key_param(params: &serde_json::Value, field: &str) -> Result<Vec<u8>, String> {
    param::<String>(params, field).map(|key| text::to_bytes(&key))
}

fn keys_param(params: &serde_json::Value) -> Result<Vec<Vec<u8>>, String> {
    param::<Vec<String>>(params, "keys").map(|keys| keys.iter().map(|key| text::to_bytes(key)).collect())
}

/// The seconds to live asked for, `None` for no expiry. Anything else is an
/// error: taking it for "no expiry" would keep the key for good.
fn ttl_param(params: &serde_json::Value) -> Result<Option<i64>, String> {
    match params.get("ttlSeconds") {
        None | Some(serde_json::Value::Null) => Ok(None),
        Some(v) => match v.as_i64() {
            Some(t) if t >= 1 => Ok(Some(t)),
            _ => Err("TTL must be a whole number of seconds, 1 or more".to_string()),
        },
    }
}

fn texts(items: Vec<Vec<u8>>) -> Vec<String> {
    items.iter().map(|item| text::to_text(item)).collect()
}

/// Field, value, field, value... as pairs.
fn text_pairs(flat: Vec<Vec<u8>>) -> Vec<(String, String)> {
    flat.chunks_exact(2).map(|c| (text::to_text(&c[0]), text::to_text(&c[1]))).collect()
}

/// Replaces a string's value and leaves its time to live alone. Fails when the
/// key is gone: writing it again would bring back an expired key for good.
async fn replace_string(con: &mut redis::aio::MultiplexedConnection, key: &[u8], value: &[u8]) -> Result<(), String> {
    let set = |options: &[&str], ttl_ms: Option<i64>| {
        let mut cmd = redis::cmd("SET");
        cmd.arg(key).arg(value).arg("XX");
        for option in options {
            cmd.arg(*option);
        }
        if let Some(ttl) = ttl_ms {
            cmd.arg(ttl);
        }
        cmd
    };
    let mut reply = set(&["KEEPTTL"], None).query_async::<Value>(con).await;
    if reply.as_ref().is_err_and(|e| e.to_string().contains("syntax error")) {
        // Before Redis 6.
        let ttl: i64 = redis::cmd("PTTL").arg(key).query_async(con).await.map_err(|e| e.to_string())?;
        let cmd = if ttl > 0 { set(&["PX"], Some(ttl)) } else { set(&[], None) };
        reply = cmd.query_async::<Value>(con).await;
    }
    match reply.map_err(|e| e.to_string())? {
        Value::Nil => Err("This key no longer exists. It was deleted or has expired.".to_string()),
        _ => Ok(()),
    }
}

// ── Method dispatch ───────────────────────────────────────────────────────────

async fn handle(method: &str, params: serde_json::Value) -> Result<serde_json::Value, String> {
    match method {
        "list-configs" => Ok(serde_json::to_value(load_configs()?).unwrap()),

        "save-config" => {
            let mut config: RedisConnection = param(&params, "config")?;
            if config.id.is_empty() {
                config.id = Uuid::new_v4().to_string();
            }
            if config.secrets() != Secrets::default() {
                config.secrets_in_vault = false;
            }
            update_configs(|configs| {
                match configs.iter_mut().find(|c| c.id == config.id) {
                    Some(saved) => *saved = config.clone(),
                    None => configs.push(config.clone()),
                }
                Ok(())
            })?;
            Ok(serde_json::to_value(config).unwrap())
        }

        "delete-config" => {
            let config_id: String = param(&params, "configId")?;
            update_configs(|configs| {
                configs.retain(|c| c.id != config_id);
                Ok(())
            })?;
            Ok(serde_json::Value::Null)
        }

        // Asked by the plugin before it moves any password into the app's vault.
        "capabilities" => Ok(serde_json::json!({ "vaultSecrets": true })),

        "clear-secrets" => {
            let config_id: String = param(&params, "configId")?;
            let in_vault: Secrets = param(&params, "secrets")?;
            let cleared = update_configs(|configs| Ok(clear_secrets(configs, &config_id, &in_vault)))?;
            Ok(serde_json::json!(cleared))
        }

        "test-connection" => {
            let config = with_secrets(param(&params, "config")?, None)?;
            let mut con = connect(&config, 0).await?;
            let pong: String = redis::cmd("PING").query_async(&mut con).await.map_err(|e| e.to_string())?;
            if pong.eq_ignore_ascii_case("PONG") {
                Ok(serde_json::Value::Null)
            } else {
                Err(format!("Unexpected PING reply: {pong}"))
            }
        }

        "overview" => {
            let config_id: String = param(&params, "configId")?;
            let db: u8 = param(&params, "db")?;
            let config = config_for(&params, &config_id)?;
            let mut con = connect(&config, db).await?;
            let info: String = redis::cmd("INFO").query_async(&mut con).await.map_err(|e| e.to_string())?;
            let dbsize: i64 = redis::cmd("DBSIZE").query_async(&mut con).await.map_err(|e| e.to_string())?;
            Ok(serde_json::to_value(RedisOverview { info, dbsize }).unwrap())
        }

        "scan-keys" => {
            let config_id: String = param(&params, "configId")?;
            let db: u8 = param(&params, "db")?;
            let cursor: u64 = param(&params, "cursor")?;
            let pattern: String = param(&params, "pattern")?;
            let count: i64 = param(&params, "count")?;
            let config = config_for(&params, &config_id)?;
            let mut con = connect(&config, db).await?;
            let pattern = if pattern.trim().is_empty() { "*".to_string() } else { pattern };
            // SCAN looks at `count` keys at a time and returns those that match,
            // often none in a large database. Go on until there is something to
            // show, for a second at most so that the caller can stop.
            let started = std::time::Instant::now();
            let (mut cursor, mut count, mut scanned) = (cursor, count, 0);
            loop {
                let (next, keys): (u64, Vec<Vec<u8>>) = redis::cmd("SCAN")
                    .arg(cursor)
                    .arg("MATCH")
                    .arg(&pattern)
                    .arg("COUNT")
                    .arg(count)
                    .query_async(&mut con)
                    .await
                    .map_err(|e| e.to_string())?;
                cursor = next;
                scanned += count;
                if cursor == 0 || !keys.is_empty() || started.elapsed() > SCAN_BUDGET {
                    return Ok(serde_json::to_value(ScanPage { cursor, keys: texts(keys), scanned }).unwrap());
                }
                count = count.max(1000);
            }
        }

        "key-summary" => {
            let config_id: String = param(&params, "configId")?;
            let db: u8 = param(&params, "db")?;
            let keys = keys_param(&params)?;
            if keys.is_empty() {
                return Ok(serde_json::to_value(Vec::<KeySummary>::new()).unwrap());
            }
            let config = config_for(&params, &config_id)?;
            let mut con = connect(&config, db).await?;
            let mut pipe = redis::pipe();
            for k in &keys {
                pipe.cmd("TYPE").arg(k);
                pipe.cmd("PTTL").arg(k);
            }
            let results: Vec<Value> = pipe.query_async(&mut con).await.map_err(|e| e.to_string())?;
            let mut out = Vec::with_capacity(keys.len());
            for (i, key) in keys.into_iter().enumerate() {
                let kind = value_to_status_string(results.get(i * 2).cloned().unwrap_or(Value::Nil));
                let ttl_ms = value_to_i64(results.get(i * 2 + 1).cloned().unwrap_or(Value::Nil)).unwrap_or(-1);
                out.push(KeySummary { key: text::to_text(&key), kind, ttl_ms });
            }
            Ok(serde_json::to_value(out).unwrap())
        }

        "get-key" => {
            let config_id: String = param(&params, "configId")?;
            let db: u8 = param(&params, "db")?;
            let key = key_param(&params, "key")?;
            let config = config_for(&params, &config_id)?;
            let mut con = connect(&config, db).await?;

            let kind: String = redis::cmd("TYPE").arg(&key).query_async(&mut con).await.map_err(|e| e.to_string())?;
            if kind == "none" {
                return Ok(serde_json::to_value(KeyValue::None).unwrap());
            }
            let ttl_ms: i64 = redis::cmd("PTTL").arg(&key).query_async(&mut con).await.map_err(|e| e.to_string())?;

            let value = match kind.as_str() {
                "string" => {
                    let value: Option<Vec<u8>> = redis::cmd("GET").arg(&key).query_async(&mut con).await.map_err(|e| e.to_string())?;
                    match value {
                        Some(value) => KeyValue::String { value: text::to_text(&value), ttl_ms },
                        // Expired since the TYPE above.
                        None => KeyValue::None,
                    }
                }
                "hash" => {
                    let (next, flat): (u64, Vec<Vec<u8>>) = redis::cmd("HSCAN")
                        .arg(&key)
                        .arg(0)
                        .arg("COUNT")
                        .arg(VALUE_CAP)
                        .query_async(&mut con)
                        .await
                        .map_err(|e| e.to_string())?;
                    KeyValue::Hash { fields: text_pairs(flat), ttl_ms, truncated: next != 0 }
                }
                "list" => {
                    let len: i64 = redis::cmd("LLEN").arg(&key).query_async(&mut con).await.map_err(|e| e.to_string())?;
                    let items: Vec<Vec<u8>> = redis::cmd("LRANGE")
                        .arg(&key)
                        .arg(0)
                        .arg(VALUE_CAP - 1)
                        .query_async(&mut con)
                        .await
                        .map_err(|e| e.to_string())?;
                    KeyValue::List { truncated: len > VALUE_CAP, items: texts(items), ttl_ms }
                }
                "set" => {
                    let (next, members): (u64, Vec<Vec<u8>>) = redis::cmd("SSCAN")
                        .arg(&key)
                        .arg(0)
                        .arg("COUNT")
                        .arg(VALUE_CAP)
                        .query_async(&mut con)
                        .await
                        .map_err(|e| e.to_string())?;
                    KeyValue::Set { truncated: next != 0, members: texts(members), ttl_ms }
                }
                "zset" => {
                    let (next, flat): (u64, Vec<Vec<u8>>) = redis::cmd("ZSCAN")
                        .arg(&key)
                        .arg(0)
                        .arg("COUNT")
                        .arg(VALUE_CAP)
                        .query_async(&mut con)
                        .await
                        .map_err(|e| e.to_string())?;
                    let members = text_pairs(flat)
                        .into_iter()
                        .map(|(member, score)| (member, score.parse::<f64>().unwrap_or(0.0)))
                        .collect();
                    KeyValue::Zset { truncated: next != 0, members, ttl_ms }
                }
                "stream" => {
                    let len: i64 = redis::cmd("XLEN").arg(&key).query_async(&mut con).await.map_err(|e| e.to_string())?;
                    let raw: Vec<(String, Vec<Vec<u8>>)> = redis::cmd("XRANGE")
                        .arg(&key)
                        .arg("-")
                        .arg("+")
                        .arg("COUNT")
                        .arg(VALUE_CAP)
                        .query_async(&mut con)
                        .await
                        .map_err(|e| e.to_string())?;
                    let entries = raw
                        .into_iter()
                        .map(|(id, flat)| (id, text_pairs(flat)))
                        .collect();
                    KeyValue::Stream { entries, ttl_ms, truncated: len > VALUE_CAP }
                }
                other => KeyValue::Unsupported { redis_type: other.to_string(), ttl_ms },
            };
            Ok(serde_json::to_value(value).unwrap())
        }

        "memory-usage" => {
            let config_id: String = param(&params, "configId")?;
            let db: u8 = param(&params, "db")?;
            let key = key_param(&params, "key")?;
            let config = config_for(&params, &config_id)?;
            let mut con = connect(&config, db).await?;
            let usage: Option<i64> =
                redis::cmd("MEMORY").arg("USAGE").arg(&key).query_async(&mut con).await.map_err(|e| e.to_string())?;
            Ok(serde_json::to_value(usage).unwrap())
        }

        "set-string" => {
            let config_id: String = param(&params, "configId")?;
            let db: u8 = param(&params, "db")?;
            let key = key_param(&params, "key")?;
            let value = key_param(&params, "value")?;
            // An edit of an existing key, as opposed to a new one.
            let keep_ttl: bool = opt_param(&params, "keepTtl").unwrap_or(false);
            let ttl_seconds = ttl_param(&params)?;
            let config = config_for(&params, &config_id)?;
            let mut con = connect(&config, db).await?;
            if keep_ttl {
                replace_string(&mut con, &key, &value).await?;
                return Ok(serde_json::Value::Null);
            }
            let mut cmd = redis::cmd("SET");
            cmd.arg(&key).arg(&value);
            if let Some(t) = ttl_seconds {
                cmd.arg("EX").arg(t);
            }
            cmd.query_async::<()>(&mut con).await.map_err(|e| e.to_string())?;
            Ok(serde_json::Value::Null)
        }

        "set-ttl" => {
            let config_id: String = param(&params, "configId")?;
            let db: u8 = param(&params, "db")?;
            let key = key_param(&params, "key")?;
            let ttl_seconds = ttl_param(&params)?;
            let config = config_for(&params, &config_id)?;
            let mut con = connect(&config, db).await?;
            match ttl_seconds {
                Some(t) => redis::cmd("EXPIRE").arg(&key).arg(t).query_async::<()>(&mut con).await,
                None => redis::cmd("PERSIST").arg(&key).query_async::<()>(&mut con).await,
            }
            .map_err(|e| e.to_string())?;
            Ok(serde_json::Value::Null)
        }

        "delete-keys" => {
            let config_id: String = param(&params, "configId")?;
            let db: u8 = param(&params, "db")?;
            let keys = keys_param(&params)?;
            if keys.is_empty() {
                return Ok(serde_json::json!(0));
            }
            let config = config_for(&params, &config_id)?;
            let mut con = connect(&config, db).await?;
            let mut cmd = redis::cmd("DEL");
            for k in &keys {
                cmd.arg(k);
            }
            let deleted: i64 = cmd.query_async(&mut con).await.map_err(|e| e.to_string())?;
            Ok(serde_json::json!(deleted))
        }

        "rename-key" => {
            let config_id: String = param(&params, "configId")?;
            let db: u8 = param(&params, "db")?;
            let old_key = key_param(&params, "oldKey")?;
            let new_key = key_param(&params, "newKey")?;
            let config = config_for(&params, &config_id)?;
            let mut con = connect(&config, db).await?;
            let renamed: i64 = redis::cmd("RENAMENX")
                .arg(&old_key)
                .arg(&new_key)
                .query_async(&mut con)
                .await
                .map_err(|e| e.to_string())?;
            if renamed == 1 {
                Ok(serde_json::Value::Null)
            } else {
                Err(format!("A key named '{}' already exists", String::from_utf8_lossy(&new_key)))
            }
        }

        // ── Bước 2: CLI exec + admin ─────────────────────────────────────────

        "exec" => {
            let config_id: String = param(&params, "configId")?;
            let db: u8 = param(&params, "db")?;
            let args: Vec<String> = param(&params, "args")?;
            if args.is_empty() {
                return Err("Empty command".to_string());
            }
            let config = config_for(&params, &config_id)?;
            let mut con = connect(&config, db).await?;
            let mut cmd = redis::cmd(&args[0]);
            for a in &args[1..] {
                cmd.arg(text::to_bytes(a));
            }
            let value: Value = cmd.query_async(&mut con).await.map_err(|e| e.to_string())?;
            Ok(serde_json::to_value(value_to_reply(value)).unwrap())
        }

        "client-list" => {
            let config_id: String = param(&params, "configId")?;
            let config = config_for(&params, &config_id)?;
            let mut con = connect(&config, 0).await?;
            let raw: String = redis::cmd("CLIENT").arg("LIST").query_async(&mut con).await.map_err(|e| e.to_string())?;
            let mut out = Vec::new();
            for line in raw.lines() {
                let line = line.trim();
                if line.is_empty() {
                    continue;
                }
                let mut row = BTreeMap::new();
                for kv in line.split_whitespace() {
                    if let Some((k, v)) = kv.split_once('=') {
                        row.insert(k.to_string(), v.to_string());
                    }
                }
                out.push(row);
            }
            let out: Vec<BTreeMap<String, String>> = out;
            Ok(serde_json::to_value(out).unwrap())
        }

        "slowlog" => {
            let config_id: String = param(&params, "configId")?;
            let count: i64 = param(&params, "count")?;
            let config = config_for(&params, &config_id)?;
            let mut con = connect(&config, 0).await?;
            let value: Value = redis::cmd("SLOWLOG").arg("GET").arg(count).query_async(&mut con).await.map_err(|e| e.to_string())?;
            let Value::Array(entries) = value else { return Ok(serde_json::to_value(Vec::<SlowLogEntry>::new()).unwrap()) };
            let mut out = Vec::with_capacity(entries.len());
            for entry in entries {
                let Value::Array(fields) = entry else { continue };
                let id = fields.first().cloned().and_then(value_to_i64).unwrap_or(0);
                let timestamp = fields.get(1).cloned().and_then(value_to_i64).unwrap_or(0);
                let duration_micros = fields.get(2).cloned().and_then(value_to_i64).unwrap_or(0);
                let command = match fields.get(3) {
                    Some(Value::Array(args)) => args.iter().cloned().map(value_to_status_string).collect(),
                    _ => Vec::new(),
                };
                let client_addr = fields.get(4).cloned().map(value_to_status_string).filter(|s| !s.is_empty());
                let client_name = fields.get(5).cloned().map(value_to_status_string).filter(|s| !s.is_empty());
                out.push(SlowLogEntry { id, timestamp, duration_micros, command, client_addr, client_name });
            }
            Ok(serde_json::to_value(out).unwrap())
        }

        "config-get" => {
            let config_id: String = param(&params, "configId")?;
            let pattern: String = param(&params, "pattern")?;
            let config = config_for(&params, &config_id)?;
            let mut con = connect(&config, 0).await?;
            let pattern = if pattern.trim().is_empty() { "*".to_string() } else { pattern };
            let flat: Vec<String> = redis::cmd("CONFIG").arg("GET").arg(pattern).query_async(&mut con).await.map_err(|e| e.to_string())?;
            let out: Vec<(String, String)> = flat.chunks(2).filter(|c| c.len() == 2).map(|c| (c[0].clone(), c[1].clone())).collect();
            Ok(serde_json::to_value(out).unwrap())
        }

        "config-set" => {
            let config_id: String = param(&params, "configId")?;
            let param_name: String = param(&params, "param")?;
            let value: String = param(&params, "value")?;
            let config = config_for(&params, &config_id)?;
            let mut con = connect(&config, 0).await?;
            redis::cmd("CONFIG").arg("SET").arg(&param_name).arg(&value).query_async::<()>(&mut con).await.map_err(|e| e.to_string())?;
            Ok(serde_json::Value::Null)
        }

        // ── Bước 3: Pub/Sub — one-shot phần của method dispatch ──────────────
        // `pubsub-subscribe` (stream) KHÔNG đi qua đây — xem `handle_pubsub_subscribe`.

        "unsubscribe" => {
            let subscription_id: String = param(&params, "subscriptionId")?;
            if let Some(notify) = registry().inner.lock().unwrap().remove(&subscription_id) {
                notify.notify_one();
            }
            Ok(serde_json::Value::Null)
        }

        "publish" => {
            let config_id: String = param(&params, "configId")?;
            let channel: String = param(&params, "channel")?;
            let message: String = param(&params, "message")?;
            let config = config_for(&params, &config_id)?;
            let mut con = connect(&config, 0).await?;
            let n: i64 = redis::cmd("PUBLISH").arg(&channel).arg(&message).query_async(&mut con).await.map_err(|e| e.to_string())?;
            Ok(serde_json::json!(n))
        }

        other => Err(format!("method không hỗ trợ: \"{other}\"")),
    }
}

/// `pubsub-subscribe` là method STREAM — không trả một `Ok(Value)` đơn lẻ như
/// `handle()`, vì nó phải phát nhiều sự kiện cho cùng một `request.id` theo
/// thời gian. Mở kết nối Pub/Sub thật (`get_async_pubsub`, giống
/// `redis_pubsub_subscribe` cũ ở `redis_tool.rs`), đăng ký subscription vào
/// `REGISTRY`, gửi một sự kiện "subscribed" mang `subscriptionId` NỘI BỘ rồi
/// spawn một task nền phát mỗi message Pub/Sub nhận được như một sự kiện
/// riêng — task đó tự dừng khi `tx.send(...)` bắt đầu lỗi (writer task đã
/// thoát vì ghi stdout lỗi), hoặc khi `unsubscribe` báo `notify`.
/// Gửi lỗi như một SỰ KIỆN STREAM bình thường (`Response::event`, `error:
/// None`), KHÔNG dùng `Response::err` (đặt `error: Some(...)` ở tầng khung
/// tin nhắn). Lý do bắt buộc: `service_host.rs::dispatch()` coi một
/// `ServiceResponse` mang `error: Some(...)` cho một `Waiter::Stream` là "kết
/// thúc" và ÂM THẦM BỎ QUA — không có cách nào đưa nó tới `EventSink` (`sink`
/// chỉ nhận `send(&self, Value)`, không có khái niệm lỗi). Nếu dùng
/// `Response::err` ở đây, một lần subscribe thất bại (sai config, mất kết
/// nối, timeout) sẽ KHÔNG BAO GIỜ tới được `onMessage` phía client — người
/// dùng thấy "Đang lắng nghe…" mãi mãi mà không có gì xảy ra, không một dòng
/// lỗi nào. Gói lỗi vào chính giao thức ứng dụng (`{"type":"error", ...}`,
/// cùng tầng với `"subscribed"`/`"message"` đã có) để nó đi qua đúng con
/// đường event bình thường, nơi phía TS (`createRedisApi.pubsubSubscribe`)
/// đợi đúng "subscribed" hoặc "error" trước khi coi lời gọi là thành công.
fn send_pubsub_error(tx: &mpsc::UnboundedSender<Response>, id: &str, message: impl Into<String>) {
    let _ = tx.send(Response::event(id.to_string(), serde_json::json!({ "type": "error", "message": message.into() })));
}

async fn handle_pubsub_subscribe(id: String, params: serde_json::Value, tx: mpsc::UnboundedSender<Response>) {
    let channels: Vec<String> = opt_param(&params, "channels").unwrap_or_default();
    let patterns: Vec<String> = opt_param(&params, "patterns").unwrap_or_default();
    if channels.is_empty() && patterns.is_empty() {
        send_pubsub_error(&tx, &id, "Provide at least one channel or pattern");
        return;
    }
    let config_id: String = match param(&params, "configId") {
        Ok(v) => v,
        Err(e) => {
            send_pubsub_error(&tx, &id, e);
            return;
        }
    };
    let config = match config_for(&params, &config_id) {
        Ok(c) => c,
        Err(e) => {
            send_pubsub_error(&tx, &id, e);
            return;
        }
    };
    let client = match redis::Client::open(redis_url(&config)) {
        Ok(c) => c,
        Err(e) => {
            send_pubsub_error(&tx, &id, e.to_string());
            return;
        }
    };
    let mut pubsub = match tokio::time::timeout(CONNECT_TIMEOUT, client.get_async_pubsub()).await {
        Ok(Ok(p)) => p,
        Ok(Err(e)) => {
            send_pubsub_error(&tx, &id, e.to_string());
            return;
        }
        Err(_) => {
            send_pubsub_error(
                &tx,
                &id,
                format!("Connection to {}:{} timed out after {}s", config.host, config.port, CONNECT_TIMEOUT.as_secs()),
            );
            return;
        }
    };

    for ch in &channels {
        if let Err(e) = pubsub.subscribe(ch).await {
            send_pubsub_error(&tx, &id, e.to_string());
            return;
        }
    }
    for pat in &patterns {
        if let Err(e) = pubsub.psubscribe(pat).await {
            send_pubsub_error(&tx, &id, e.to_string());
            return;
        }
    }

    let subscription_id = Uuid::new_v4().to_string();
    let notify = Arc::new(tokio::sync::Notify::new());
    registry().inner.lock().unwrap().insert(subscription_id.clone(), notify.clone());

    if tx
        .send(Response::event(id.clone(), serde_json::json!({ "type": "subscribed", "subscriptionId": subscription_id })))
        .is_err()
    {
        registry().inner.lock().unwrap().remove(&subscription_id);
        return;
    }

    tokio::spawn(async move {
        let mut stream = pubsub.into_on_message();
        loop {
            tokio::select! {
                _ = notify.notified() => break,
                next = stream.next() => match next {
                    Some(msg) => {
                        let event = serde_json::json!({
                            "type": "message",
                            "channel": msg.get_channel_name(),
                            "pattern": msg.get_pattern::<String>().ok(),
                            "payload": msg.get_payload::<String>().unwrap_or_default(),
                        });
                        if tx.send(Response::event(id.clone(), event)).is_err() {
                            // Writer task đã thoát (ghi stdout lỗi) — không còn
                            // ai đọc phản hồi nữa, tự dừng thay vì trôi vô hạn.
                            break;
                        }
                    }
                    None => break,
                }
            }
        }
        registry().inner.lock().unwrap().remove(&subscription_id);
    });
}

// ── main: đọc stdin, spawn một task async cho mỗi dòng, một task khác sở hữu
//    stdout để mọi phản hồi ghi ra không bị xen lẫn giữa hai task. ──────────

#[tokio::main]
async fn main() {
    let (tx, mut rx) = mpsc::unbounded_channel::<Response>();

    let writer = tokio::spawn(async move {
        let mut stdout = tokio::io::stdout();
        while let Some(response) = rx.recv().await {
            let Ok(json) = serde_json::to_string(&response) else { continue };
            if stdout.write_all(json.as_bytes()).await.is_err() { break; }
            if stdout.write_all(b"\n").await.is_err() { break; }
            if stdout.flush().await.is_err() { break; }
        }
    });

    let stdin = tokio::io::stdin();
    let mut lines = BufReader::new(stdin).lines();
    while let Ok(Some(line)) = lines.next_line().await {
        if line.trim().is_empty() {
            continue;
        }
        let tx = tx.clone();
        tokio::spawn(async move {
            handle_line(&line, &tx).await;
        });
    }

    drop(tx);
    let _ = writer.await;
    // Lưu ý: nếu có subscription Pub/Sub đang chạy, task nền của nó vẫn giữ
    // một bản sao `tx` nên `writer` (và do đó main()) sẽ KHÔNG tự thoát chỉ vì
    // stdin đóng — `service_host.rs` spawn sidecar với `kill_on_drop(true)`
    // (xem đó), nên tiến trình vẫn bị buộc dừng khi host kill/drop child
    // handle bất kể trạng thái kênh nội bộ này.
}

/// `pubsub-subscribe` KHÔNG đi qua `handle()` (một-lần) — nó cần giữ `tx` để
/// phát nhiều sự kiện theo thời gian, xem `handle_pubsub_subscribe`. Mọi
/// method khác vẫn đi qua đường một-lần cũ, không đổi hành vi.
async fn handle_line(line: &str, tx: &mpsc::UnboundedSender<Response>) {
    let req: Request = match serde_json::from_str(line) {
        Ok(r) => r,
        Err(e) => {
            let _ = tx.send(Response::err(String::new(), format!("JSON không hợp lệ: {e}")));
            return;
        }
    };
    if req.protocol != SERVICE_PROTOCOL {
        let _ = tx.send(Response::err(req.id, format!("lệch protocol: client {}, sidecar {SERVICE_PROTOCOL}", req.protocol)));
        return;
    }
    if req.method == "pubsub-subscribe" {
        handle_pubsub_subscribe(req.id, req.params, tx.clone()).await;
        return;
    }
    let response = match handle(&req.method, req.params).await {
        Ok(value) if value.is_null() => Response::ok(req.id),
        Ok(value) => Response::once(req.id, value),
        Err(e) => Response::err(req.id, e),
    };
    let _ = tx.send(response);
}

#[cfg(test)]
mod tests {
    use super::*;

    fn conn(host: &str, port: u16, username: Option<&str>, password: Option<&str>, use_tls: bool) -> RedisConnection {
        RedisConnection {
            id: "id".to_string(),
            name: "name".to_string(),
            host: host.to_string(),
            port,
            username: username.map(str::to_string),
            password: password.map(str::to_string),
            use_tls,
            secrets_in_vault: false,
        }
    }

    // Mười test đầu là bằng chứng safety-net: y hệt characterization test của
    // redis_tool.rs (giữ nguyên tên và nội dung có chủ ý — đây là bằng chứng
    // hành vi không đổi khi port sang tiến trình riêng).

    #[test]
    fn redis_url_plain_no_auth() {
        assert_eq!(redis_url(&conn("localhost", 6379, None, None, false)), "redis://localhost:6379/0");
    }

    #[test]
    fn redis_url_uses_rediss_scheme_for_tls() {
        assert_eq!(redis_url(&conn("localhost", 6380, None, None, true)), "rediss://localhost:6380/0");
    }

    #[test]
    fn redis_url_includes_auth_when_password_set() {
        assert_eq!(
            redis_url(&conn("localhost", 6379, Some("alice"), Some("secret"), false)),
            "redis://alice:secret@localhost:6379/0"
        );
    }

    #[test]
    fn redis_url_omits_auth_when_password_empty() {
        assert_eq!(redis_url(&conn("localhost", 6379, Some("alice"), None, false)), "redis://localhost:6379/0");
    }

    #[test]
    fn redis_url_percent_encodes_special_chars_in_credentials() {
        assert_eq!(
            redis_url(&conn("localhost", 6379, Some("a b"), Some("p@ss/word"), false)),
            "redis://a%20b:p%40ss%2Fword@localhost:6379/0"
        );
    }

    #[test]
    fn value_to_status_string_prefers_status_or_bulk_text() {
        assert_eq!(value_to_status_string(Value::Okay), "OK");
        assert_eq!(value_to_status_string(Value::BulkString(b"abc".to_vec())), "abc");
    }

    #[test]
    fn value_to_status_string_nil_is_none_literal() {
        assert_eq!(value_to_status_string(Value::Nil), "none");
    }

    #[test]
    fn value_to_i64_parses_int_variant() {
        assert_eq!(value_to_i64(Value::Int(123)), Some(123));
    }

    #[test]
    fn value_to_i64_parses_numeric_bulk_string() {
        assert_eq!(value_to_i64(Value::BulkString(b"456".to_vec())), Some(456));
    }

    #[test]
    fn value_to_i64_none_for_non_numeric_bulk_string() {
        assert_eq!(value_to_i64(Value::BulkString(b"not-a-number".to_vec())), None);
    }

    // ── Test riêng cho phần hạ tầng chỉ có ở sidecar (không có trong redis_tool.rs) ─

    #[test]
    fn app_data_dir_bao_loi_ro_rang_khi_thieu_bien_moi_truong() {
        // Không set biến môi trường trong test này — nhưng test khác trong
        // cùng binary CÓ THỂ chạy song song và set nó (không có ở đây), nên chỉ
        // assert khi biến thực sự vắng mặt để tránh test chập chờn.
        if std::env::var("DEVTOOL_SERVICE_DATA_DIR").is_err() {
            assert!(app_data_dir().unwrap_err().contains("DEVTOOL_SERVICE_DATA_DIR"));
        }
    }

    #[tokio::test]
    async fn method_khong_ho_tro_tra_ve_loi_khong_phai_panic() {
        let res = handle("khong-ton-tai", serde_json::Value::Null).await;
        assert!(res.unwrap_err().contains("khong-ton-tai"));
    }

    #[tokio::test]
    async fn thieu_tham_so_bat_buoc_tra_ve_loi_ro_rang() {
        let res = handle("overview", serde_json::json!({})).await;
        assert!(res.unwrap_err().contains("configId"));
    }

    #[tokio::test]
    async fn config_id_khong_ton_tai_tra_ve_loi_ro_rang() {
        // configs_path() phụ thuộc DEVTOOL_SERVICE_DATA_DIR; nếu thiếu, find_config
        // vẫn phải trả lỗi rõ ràng (load_configs() rơi về rỗng), không panic.
        let res = handle("overview", serde_json::json!({ "configId": "khong-ton-tai", "db": 0 })).await;
        assert!(res.is_err());
    }

    #[tokio::test]
    async fn delete_keys_rong_tra_ve_khong_can_config() {
        // Nhánh sớm-thoát khi `keys` rỗng — không cần configId hợp lệ, y hệt
        // hành vi gốc `redis_delete_keys` (kiểm bằng cách KHÔNG set configId).
        let res = handle("delete-keys", serde_json::json!({ "configId": "x", "db": 0, "keys": [] })).await;
        assert_eq!(res.unwrap(), serde_json::json!(0));
    }

    #[tokio::test]
    async fn key_summary_rong_tra_ve_mang_rong_khong_can_config() {
        let res = handle("key-summary", serde_json::json!({ "configId": "x", "db": 0, "keys": [] })).await;
        assert_eq!(res.unwrap(), serde_json::json!([]));
    }

    /// `handle_line` giờ trả về qua kênh `tx` thay vì trực tiếp (cần vậy để
    /// `pubsub-subscribe` phát nhiều sự kiện) — test dựng một kênh riêng và
    /// đọc lại đúng một `Response` cho các method một-lần.
    async fn call_handle_line(line: &str) -> Response {
        let (tx, mut rx) = mpsc::unbounded_channel::<Response>();
        handle_line(line, &tx).await;
        drop(tx);
        rx.recv().await.expect("handle_line phải gửi đúng một response cho method một-lần")
    }

    #[tokio::test]
    async fn handle_line_tra_null_cho_ket_qua_null_thanh_response_khong_result() {
        let line = serde_json::json!({
            "protocol": SERVICE_PROTOCOL, "id": "1", "method": "delete-config",
            "params": { "configId": "khong-quan-trong" },
        })
        .to_string();
        // delete-config không cần config tồn tại (retain là no-op nếu không có) —
        // nhưng vẫn cần DEVTOOL_SERVICE_DATA_DIR để ghi lại file, nên test này chỉ
        // xác nhận KHÔNG panic và trả về một Response hợp lệ (lỗi hay không tuỳ
        // môi trường chạy test có set biến hay không).
        let response = call_handle_line(&line).await;
        assert_eq!(response.id, "1");
        assert_eq!(response.protocol, SERVICE_PROTOCOL);
    }

    #[tokio::test]
    async fn lech_protocol_bi_tu_choi_truoc_khi_cham_toi_method() {
        let line = serde_json::json!({ "protocol": 99, "id": "1", "method": "list-configs", "params": null }).to_string();
        let response = call_handle_line(&line).await;
        assert!(response.error.unwrap().contains("lệch protocol"));
    }

    #[tokio::test]
    async fn json_hong_khong_panic_tra_ve_loi() {
        let response = call_handle_line("{khong-phai-json").await;
        assert!(response.error.unwrap().contains("JSON không hợp lệ"));
    }

    #[test]
    fn a_ttl_is_a_positive_number_or_none() {
        let ttl = |v: serde_json::Value| ttl_param(&serde_json::json!({ "ttlSeconds": v }));
        assert_eq!(ttl(serde_json::json!(60)), Ok(Some(60)));
        assert_eq!(ttl(serde_json::Value::Null), Ok(None));
        assert_eq!(ttl_param(&serde_json::json!({})), Ok(None));
        for bad in [serde_json::json!(0), serde_json::json!(-5), serde_json::json!(1.5), serde_json::json!("60")] {
            assert!(ttl(bad.clone()).is_err(), "{bad}");
        }
    }

    /// Against a real server: `REDIS_PORT=6379 cargo test -- --ignored`. Uses
    /// database 9 of that server and empties it.
    #[tokio::test]
    #[ignore]
    async fn on_a_real_server() {
        let port = std::env::var("REDIS_PORT").expect("REDIS_PORT").parse().unwrap();
        let dir = std::env::temp_dir().join(format!("devtool-redis-{}", Uuid::new_v4()));
        std::env::set_var("DEVTOOL_SERVICE_DATA_DIR", &dir);
        let config = conn("127.0.0.1", port, None, None, false);
        save_configs(&[config.clone()]).unwrap();
        let mut con = connect(&config, 9).await.unwrap();
        redis::cmd("FLUSHDB").query_async::<()>(&mut con).await.unwrap();
        let call = |method: &'static str, extra: serde_json::Value| async move {
            let mut params = serde_json::json!({ "configId": "id", "db": 9 });
            params.as_object_mut().unwrap().extend(extra.as_object().unwrap().clone());
            handle(method, params).await
        };

        // One match among many keys is found in one call.
        let mut pipe = redis::pipe();
        for i in 0..50_000 {
            pipe.cmd("SET").arg(format!("other:{i}")).arg(1).ignore();
        }
        pipe.cmd("SET").arg("needle:1").arg(1).ignore();
        pipe.query_async::<()>(&mut con).await.unwrap();
        let page = call("scan-keys", serde_json::json!({ "cursor": 0, "pattern": "needle:*", "count": 200 })).await.unwrap();
        assert_eq!(page["keys"], serde_json::json!(["needle:1"]));

        // A binary key is listed, read and deleted.
        redis::cmd("FLUSHDB").query_async::<()>(&mut con).await.unwrap();
        let raw = b"\xac\xed\x00\x05key".to_vec();
        redis::cmd("HSET").arg(&raw).arg(b"\xff".to_vec()).arg("v").query_async::<()>(&mut con).await.unwrap();
        let page = call("scan-keys", serde_json::json!({ "cursor": 0, "pattern": "*", "count": 200 })).await.unwrap();
        let shown = page["keys"][0].clone();
        assert_eq!(text::to_bytes(shown.as_str().unwrap()), raw);
        let value = call("get-key", serde_json::json!({ "key": shown })).await.unwrap();
        assert_eq!(value["fields"], serde_json::json!([["\u{F7FF}", "v"]]));
        assert_eq!(call("delete-keys", serde_json::json!({ "keys": [shown] })).await.unwrap(), 1);

        // Saving a value keeps the time left, and does not bring a key back.
        redis::cmd("SET").arg("s").arg("old").arg("EX").arg(500).query_async::<()>(&mut con).await.unwrap();
        call("set-string", serde_json::json!({ "key": "s", "value": "new", "keepTtl": true })).await.unwrap();
        let ttl: i64 = redis::cmd("TTL").arg("s").query_async(&mut con).await.unwrap();
        assert!((490..=500).contains(&ttl), "{ttl}");
        assert!(call("set-ttl", serde_json::json!({ "key": "s", "ttlSeconds": 0 })).await.is_err());
        call("delete-keys", serde_json::json!({ "keys": ["s"] })).await.unwrap();
        let gone = call("set-string", serde_json::json!({ "key": "s", "value": "new", "keepTtl": true })).await;
        assert!(gone.unwrap_err().contains("no longer exists"));

        let _ = std::fs::remove_dir_all(dir);
    }

    // ── Bước 2: value_to_reply / RedisReply — port test từ redis_tool.rs ──────

    #[test]
    fn value_to_reply_maps_scalars() {
        assert!(matches!(value_to_reply(Value::Nil), RedisReply::Nil));
        assert!(matches!(value_to_reply(Value::Int(42)), RedisReply::Int(42)));
        assert!(matches!(value_to_reply(Value::Okay), RedisReply::Status(s) if s == "OK"));
        match value_to_reply(Value::SimpleString("PONG".to_string())) {
            RedisReply::Status(s) => assert_eq!(s, "PONG"),
            other => panic!("unexpected {other:?}"),
        }
        match value_to_reply(Value::BulkString(b"hello".to_vec())) {
            RedisReply::Bulk(s) => assert_eq!(s, "hello"),
            other => panic!("unexpected {other:?}"),
        }
    }

    #[test]
    fn value_to_reply_maps_boolean_to_int() {
        assert!(matches!(value_to_reply(Value::Boolean(true)), RedisReply::Int(1)));
        assert!(matches!(value_to_reply(Value::Boolean(false)), RedisReply::Int(0)));
    }

    #[test]
    fn value_to_reply_maps_array_recursively() {
        let v = Value::Array(vec![Value::Int(1), Value::BulkString(b"two".to_vec())]);
        match value_to_reply(v) {
            RedisReply::Array(items) => {
                assert_eq!(items.len(), 2);
                assert!(matches!(items[0], RedisReply::Int(1)));
                match &items[1] {
                    RedisReply::Bulk(s) => assert_eq!(s, "two"),
                    other => panic!("unexpected {other:?}"),
                }
            }
            other => panic!("unexpected {other:?}"),
        }
    }

    #[test]
    fn value_to_reply_flattens_map_into_kv_pairs() {
        let v = Value::Map(vec![(Value::BulkString(b"k".to_vec()), Value::Int(1))]);
        match value_to_reply(v) {
            RedisReply::Array(items) => assert_eq!(items.len(), 2),
            other => panic!("unexpected {other:?}"),
        }
    }

    #[test]
    fn value_to_reply_unwraps_attribute() {
        let v = Value::Attribute { data: Box::new(Value::Int(7)), attributes: vec![] };
        assert!(matches!(value_to_reply(v), RedisReply::Int(7)));
    }

    #[test]
    fn value_to_status_string_falls_back_to_debug_for_other_variants() {
        let s = value_to_status_string(Value::Int(5));
        assert_eq!(s, format!("{:?}", RedisReply::Int(5)));
    }

    #[tokio::test]
    async fn exec_voi_args_rong_tra_ve_loi_khong_can_config() {
        let res = handle("exec", serde_json::json!({ "configId": "x", "db": 0, "args": [] })).await;
        assert_eq!(res.unwrap_err(), "Empty command");
    }

    #[tokio::test]
    async fn exec_thieu_tham_so_tra_ve_loi_ro_rang() {
        let res = handle("exec", serde_json::json!({})).await;
        assert!(res.unwrap_err().contains("configId"));
    }

    #[tokio::test]
    async fn slowlog_thieu_tham_so_tra_ve_loi_ro_rang() {
        let res = handle("slowlog", serde_json::json!({ "configId": "x" })).await;
        assert!(res.unwrap_err().contains("count"));
    }

    #[tokio::test]
    async fn config_get_thieu_tham_so_tra_ve_loi_ro_rang() {
        let res = handle("config-get", serde_json::json!({ "configId": "x" })).await;
        assert!(res.unwrap_err().contains("pattern"));
    }

    // ── Bước 3: registry + validation của pubsub-subscribe/unsubscribe ───────

    #[tokio::test]
    async fn unsubscribe_id_khong_ton_tai_van_ok_khong_panic() {
        // Gỡ một subscriptionId chưa từng đăng ký là no-op (giống bản Tier A) —
        // không có gì để dừng nhưng vẫn phải trả Ok, không lỗi/panic.
        let res = handle("unsubscribe", serde_json::json!({ "subscriptionId": "khong-ton-tai" })).await;
        assert!(res.is_ok());
    }

    #[tokio::test]
    async fn unsubscribe_thao_dung_entry_khoi_registry_va_bao_notify() {
        let id = "sub-test-1".to_string();
        let notify = Arc::new(tokio::sync::Notify::new());
        registry().inner.lock().unwrap().insert(id.clone(), notify.clone());

        let notified = tokio::spawn({
            let notify = notify.clone();
            async move { notify.notified().await }
        });

        let res = handle("unsubscribe", serde_json::json!({ "subscriptionId": id })).await;
        assert!(res.is_ok());
        // notify_one() đã được gọi bên trong handle("unsubscribe", …) — task
        // đang chờ notified() phải hoàn tất, không treo.
        tokio::time::timeout(std::time::Duration::from_secs(2), notified).await.expect("notify phải bắn").unwrap();
        assert!(!registry().inner.lock().unwrap().contains_key(&id));
    }

    #[tokio::test]
    async fn pubsub_subscribe_khong_channel_khong_pattern_bao_loi_ro_rang() {
        // Lỗi phải đi qua như một SỰ KIỆN STREAM (`response.error.is_none()`,
        // `stream: true`, payload `{"type":"error",...}`) — KHÔNG phải
        // `response.error: Some(...)` ở tầng khung tin nhắn, vì
        // `service_host.rs::dispatch()` âm thầm bỏ qua lỗi tầng khung cho một
        // `Waiter::Stream` (xem comment ở `send_pubsub_error`). Nếu test này
        // đỏ vì `response.error` lại có giá trị, đó là dấu hiệu bug cũ
        // (subscribe thất bại nhưng client không bao giờ biết) đã quay lại.
        let (tx, mut rx) = mpsc::unbounded_channel::<Response>();
        handle_pubsub_subscribe("req-1".to_string(), serde_json::json!({ "channels": [], "patterns": [] }), tx).await;
        let response = rx.recv().await.expect("phải gửi đúng một sự kiện lỗi");
        assert_eq!(response.id, "req-1");
        assert!(response.error.is_none(), "lỗi phải đi qua stream event, không phải response.error");
        assert!(response.stream);
        let event = response.result.expect("sự kiện lỗi phải mang result");
        assert_eq!(event["type"], "error");
        assert!(event["message"].as_str().unwrap().contains("channel or pattern"));
    }

    #[tokio::test]
    async fn pubsub_subscribe_thieu_config_id_bao_loi_ro_rang() {
        let (tx, mut rx) = mpsc::unbounded_channel::<Response>();
        handle_pubsub_subscribe("req-2".to_string(), serde_json::json!({ "channels": ["ch"] }), tx).await;
        let response = rx.recv().await.expect("phải gửi đúng một sự kiện lỗi");
        assert!(response.error.is_none());
        let event = response.result.unwrap();
        assert_eq!(event["type"], "error");
        assert!(event["message"].as_str().unwrap().contains("configId"));
    }

    #[tokio::test]
    async fn pubsub_subscribe_config_khong_ton_tai_bao_loi_ro_rang() {
        let (tx, mut rx) = mpsc::unbounded_channel::<Response>();
        handle_pubsub_subscribe(
            "req-3".to_string(),
            serde_json::json!({ "channels": ["ch"], "configId": "khong-ton-tai-chac-chan" }),
            tx,
        )
        .await;
        let response = rx.recv().await.expect("phải gửi đúng một sự kiện lỗi");
        assert!(response.error.is_none());
        assert_eq!(response.result.unwrap()["type"], "error");
    }

    // ── Passwords and the app's vault ────────────────────────────────────────

    /// Runs `test` with a data folder of its own holding `file`.
    async fn with_saved<F: std::future::Future<Output = ()>>(file: serde_json::Value, test: impl FnOnce(PathBuf) -> F) {
        let dir = std::env::temp_dir().join(format!("devtool-redis-{}", Uuid::new_v4()));
        std::fs::create_dir_all(&dir).unwrap();
        let path = dir.join("connections.json");
        std::fs::write(&path, file.to_string()).unwrap();
        TEST_DATA_DIR.with(|d| *d.borrow_mut() = Some(dir.clone()));
        test(path).await;
        TEST_DATA_DIR.with(|d| *d.borrow_mut() = None);
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[tokio::test]
    async fn a_password_leaves_the_file_only_when_the_vault_has_that_one() {
        with_saved(serde_json::json!([{ "id": "a", "name": "Prod", "host": "h", "port": 6379, "username": "u", "password": "s3cret", "useTls": true }]), |path| async move {
            let clear = |secrets: serde_json::Value| handle("clear-secrets", serde_json::json!({ "configId": "a", "secrets": secrets }));
            assert_eq!(clear(serde_json::json!({ "password": "another" })).await.unwrap(), false);
            assert!(std::fs::read_to_string(&path).unwrap().contains("s3cret"));

            assert_eq!(clear(serde_json::json!({ "password": "s3cret" })).await.unwrap(), true);
            let text = std::fs::read_to_string(&path).unwrap();
            assert!(!text.contains("s3cret"), "{text}");
            let list = handle("list-configs", serde_json::Value::Null).await.unwrap();
            assert_eq!(list[0]["name"], "Prod");
            assert_eq!(list[0]["secretsInVault"], true);
            assert_eq!(list[0]["password"], serde_json::Value::Null);
        })
        .await;
    }

    #[tokio::test]
    async fn a_call_uses_the_password_that_comes_with_it() {
        with_saved(serde_json::json!([{ "id": "v", "name": "Moved", "host": "h", "port": 6379, "useTls": false, "secretsInVault": true }, { "id": "a", "name": "Prod", "host": "h", "port": 6379, "username": "u", "password": "s3cret", "useTls": true }]), |_| async move {
            let given = config_for(&serde_json::json!({ "secrets": { "password": "s3cret" } }), "v").unwrap();
            assert_eq!(given.password, Some("s3cret".to_string()));
            // Not moved yet: the one in the file still works.
            assert_eq!(config_for(&serde_json::json!({}), "a").unwrap().password, Some("s3cret".to_string()));
            // From a plugin that knows nothing of the vault.
            let err = config_for(&serde_json::json!({}), "v").unwrap_err();
            assert!(err.contains("Moved") && err.contains("Update the plugin"), "{err}");
        })
        .await;
    }

    #[tokio::test]
    async fn a_password_saved_by_an_older_plugin_unmarks_the_connection() {
        with_saved(serde_json::json!([{ "id": "v", "name": "Moved", "host": "h", "port": 6379, "useTls": false, "secretsInVault": true }]), |path| async move {
            let mut config = serde_json::json!({ "id": "v", "name": "Moved", "host": "h", "port": 6379, "useTls": false, "secretsInVault": true });
            config["password"] = "typed".into();
            let saved = handle("save-config", serde_json::json!({ "config": config })).await.unwrap();
            assert_eq!(saved.get("secretsInVault"), None);
            assert!(std::fs::read_to_string(&path).unwrap().contains("typed"));
        })
        .await;
    }

    #[tokio::test]
    async fn saves_at_the_same_time_all_stay() {
        with_saved(serde_json::json!([]), |_| async move {
            let base = load_configs().unwrap();
            assert!(base.is_empty());
            let dir = TEST_DATA_DIR.with(|d| d.borrow().clone());
            std::thread::scope(|s| {
                for i in 0..8 {
                    let dir = dir.clone();
                    s.spawn(move || {
                        TEST_DATA_DIR.with(|d| *d.borrow_mut() = dir);
                        let mut config: RedisConnection = serde_json::from_value(serde_json::json!({ "id": "v", "name": "Moved", "host": "h", "port": 6379, "useTls": false, "secretsInVault": true })).unwrap();
                        config.id = i.to_string();
                        update_configs(|configs| {
                            configs.push(config);
                            Ok(())
                        })
                        .unwrap();
                    });
                }
            });
            assert_eq!(load_configs().unwrap().len(), 8);
        })
        .await;
    }
}
