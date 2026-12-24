// Plugin dịch vụ (tier B) cho Kafka Explorer — port từ `kafka.rs` của
// developer-desktop-utils (bản built-in cũ, "Tier A") — Tier A đã bị xoá hẳn
// khỏi repo đó; repo này giờ là bản triển khai duy nhất còn tồn tại. Giữ
// nguyên toàn bộ logic rskafka + wire-protocol thô (metadata/offsets/groups/
// configs — rskafka không expose các API này, xem cluster.rs) và HÌNH DẠNG dữ liệu JSON
// (camelCase). Khác với bản Tier A cũ đúng những chỗ là hệ quả của việc chạy
// như tiến trình riêng —
// xem redis-client/sidecar/src/main.rs's file-level comment cho giải thích
// đầy đủ về hai điểm đó (không có AppHandle -> DEVTOOL_SERVICE_DATA_DIR; có
// thể nhiều lời gọi chồng lên nhau -> spawn một task async mỗi dòng, một
// task riêng sở hữu stdout).
//
// Realtime consumer (`consume-start`/`consume-stop`) theo ĐÚNG idiom
// pubsub-subscribe/unsubscribe của devtool-svc-redis: `consume-start` là
// method STREAM (không đi qua `handle()` một-lần) — sự kiện đầu tiên mang
// `{"type":"started","consumerId":...}` (id NỘI BỘ, khác `request.id`),
// sau đó `{"type":"message",...}` cho mỗi record, cho tới khi bị
// `consume-stop` (method khác, mang đúng `consumerId`) dừng tay, hoặc tự
// dừng khi ghi stdout bắt đầu lỗi (host đã đóng ống). Lỗi trong lúc chạy
// (topic biến mất, mất kết nối) gói vào `{"type":"error",...}` — KHÔNG dùng
// `Response::err` — cùng lý do redis's `send_pubsub_error` giải thích: một
// stream mang `error` ở tầng khung tin bị `service_host.rs::dispatch()` coi
// là "kết thúc" và bỏ qua, không bao giờ tới được `onMessage` phía client.

mod cluster;
mod private_file;

use cluster::{Cluster, TopicPartition, EARLIEST, LATEST};
use rskafka::client::error::{Error as ClientError, ProtocolError};
use rskafka::client::{ClientBuilder, partition::{Compression, OffsetAt, UnknownTopicHandling}};
use rskafka::record::Record;
use serde::{Deserialize, Serialize};
use chrono::Utc;
use std::collections::HashMap;
use std::path::PathBuf;
use std::sync::{Arc, Mutex, OnceLock};
use tokio::io::{AsyncBufReadExt, AsyncWriteExt, BufReader};
use tokio::sync::mpsc;
use tokio::task::JoinSet;
use base64::Engine;
use uuid::Uuid;

pub const SERVICE_PROTOCOL: u32 = 1;

// ── Khung tin nhắn (giống mọi sidecar khác — xem devtool-svc-echo) ──────────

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
    fn event(id: String, result: serde_json::Value) -> Self {
        Self { protocol: SERVICE_PROTOCOL, id, result: Some(result), error: None, stream: true, done: false }
    }
}

// ── Data types — giữ nguyên hình dạng camelCase của kafka.rs ────────────────

// ── Data types ────────────────────────────────────────────────────────────────

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BrokerConfig {
    pub id: String,
    pub name: String,
    pub bootstrap_servers: String,
    pub sasl_mechanism: Option<String>,
    pub sasl_username: Option<String>,
    pub ssl_enabled: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TopicSummary {
    pub name: String,
    pub partition_count: i32,
    pub replication_factor: i32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PartitionInfo {
    pub id: i32,
    pub leader: i32,
    pub earliest_offset: i64,
    pub latest_offset: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GroupLag {
    pub group_id: String,
    pub partition: i32,
    pub committed_offset: i64,
    pub lag: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TopicDetails {
    pub name: String,
    pub partitions: Vec<PartitionInfo>,
    pub replication_factor: i32,
    /// What could not be read, e.g. offsets of a broker that is down.
    pub warnings: Vec<String>,
}

/// Groups found, and why some may be missing.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GroupList<T> {
    pub groups: Vec<T>,
    pub warnings: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TopicConfig {
    pub name: String,
    pub value: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GroupSummary {
    pub group_id: String,
    pub state: String,
    pub protocol_type: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Assignment {
    pub topic: String,
    pub partition: i32,
    pub committed_offset: i64,
    pub lag: i64,
    // The member currently assigned this partition, if the group is active.
    // None for committed offsets with no live owner (e.g. Empty groups).
    pub client_id: Option<String>,
    pub client_host: Option<String>,
    pub member_id: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GroupMember {
    pub member_id: String,
    pub client_id: String,
    pub client_host: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GroupDetails {
    pub group_id: String,
    pub state: String,
    pub member_count: i32,
    pub members: Vec<GroupMember>,
    pub assignments: Vec<Assignment>,
    pub warnings: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProduceResult {
    pub partition: i32,
    pub offset: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct KafkaMessage {
    pub offset: i64,
    pub partition: i32,
    pub timestamp: String,
    pub key: Option<String>,
    pub value: Option<String>,
    pub headers: std::collections::BTreeMap<String, String>,
}

/// A record delivered by the realtime (anonymous) consumer. Carries the value
/// both as UTF-8 text (when decodable) and base64 of the raw bytes, so the UI can
/// render it as plain string, prettified JSON, or a hex dump.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct KafkaConsumedMessage {
    pub partition: i32,
    pub offset: i64,
    pub timestamp: String,
    pub key: Option<String>,
    /// UTF-8 value when decodable, else null.
    pub value: Option<String>,
    /// Raw value bytes, base64-encoded (None when the record had no value).
    pub value_b64: Option<String>,
    pub headers: std::collections::BTreeMap<String, String>,
}


#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BatchRecord {
    pub key: Option<String>,
    pub value: String,
    #[serde(default)]
    pub headers: HashMap<String, String>,
}

// ── Config persistence ───────────────────────────────────────────────────────
//
// Thư mục RIÊNG của sidecar này (`DEVTOOL_SERVICE_DATA_DIR` —
// `<app_data>/service-data/devtool-svc-kafka/`) — xem redis-client/sidecar's
// comment tương ứng cho lý do cách ly bằng thư mục, không phải bằng tên file.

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
    Ok(app_data_dir()?.join("brokers.json"))
}

/// The saved connections. A file that cannot be read is an error, not an empty
/// list: the next save would replace it.
fn load_configs() -> Result<Vec<BrokerConfig>, String> {
    let path = configs_path()?;
    let text = match std::fs::read_to_string(&path) {
        Ok(text) => text,
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => return Ok(Vec::new()),
        Err(e) => return Err(format!("{}: {e}", path.display())),
    };
    serde_json::from_str(&text).map_err(|e| format!("{} is damaged: {e}", path.display()))
}

fn save_configs(configs: &[BrokerConfig]) -> Result<(), String> {
    let path = configs_path()?;
    if let Some(parent) = path.parent() {
        std::fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }
    let json = serde_json::to_string_pretty(configs).map_err(|e| e.to_string())?;
    private_file::replace(&path, &json).map_err(|e| e.to_string())
}

/// Held while the file is read, changed and written back: calls run at the same
/// time, and two of them could otherwise undo each other's change.
static CONFIGS_LOCK: Mutex<()> = Mutex::new(());

/// Changes the saved connections.
fn update_configs(change: impl FnOnce(&mut Vec<BrokerConfig>)) -> Result<(), String> {
    let _guard = CONFIGS_LOCK.lock().unwrap_or_else(|e| e.into_inner());
    let mut configs = load_configs()?;
    change(&mut configs);
    save_configs(&configs)
}

/// Whether the file still has a SASL password. Earlier versions saved one that
/// came through MCP, though this plugin has never logged in with SASL.
fn holds_password(text: &str) -> bool {
    serde_json::from_str::<Vec<serde_json::Value>>(text)
        .is_ok_and(|configs| configs.iter().any(|c| c.get("saslPassword").is_some_and(|p| !p.is_null())))
}

/// Takes such passwords out of the file: `BrokerConfig` has no field for them,
/// so saving what was read is enough.
fn drop_passwords() -> Result<(), String> {
    if std::fs::read_to_string(configs_path()?).is_ok_and(|text| holds_password(&text)) {
        update_configs(|_| {})?;
    }
    Ok(())
}

fn find_config(config_id: &str) -> Result<BrokerConfig, String> {
    load_configs()?
        .into_iter()
        .find(|c| c.id == config_id)
        .ok_or_else(|| format!("Broker config '{}' not found", config_id))
}

// ── rskafka client ────────────────────────────────────────────────────────────

fn parse_brokers(bootstrap_servers: &str) -> Vec<String> {
    bootstrap_servers
        .split(',')
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .collect()
}

/// Validate create-topic inputs before any broker call, so obviously-invalid
/// requests (empty name, 0/negative/absurd partition count, bad RF) are
/// rejected client-side with a clear message.
fn validate_create_topic(name: &str, num_partitions: i32, replication_factor: i16) -> Result<(), String> {
    if name.trim().is_empty() {
        return Err("Topic name is required".into());
    }
    if !(1..=10_000).contains(&num_partitions) {
        return Err(format!("Partitions must be between 1 and 10000 (got {num_partitions})"));
    }
    if replication_factor < 1 {
        return Err(format!("Replication factor must be at least 1 (got {replication_factor})"));
    }
    Ok(())
}

async fn make_client(config: &BrokerConfig) -> Result<rskafka::client::Client, String> {
    let brokers = parse_brokers(&config.bootstrap_servers);
    if brokers.is_empty() {
        return Err("No broker addresses specified".to_string());
    }
    ClientBuilder::new(brokers)
        .build()
        .await
        .map_err(|e| e.to_string())
}

async fn open_cluster(config: &BrokerConfig) -> Result<Cluster, String> {
    Cluster::open(&parse_brokers(&config.bootstrap_servers)).await
}

fn lag(latest: i64, committed: i64) -> i64 {
    if latest >= 0 && committed >= 0 { latest - committed } else { -1 }
}

/// Where to start reading so that the last `limit` records are included.
/// Offsets below `earliest` have been deleted; asking for them is an error.
fn first_offset(requested: i64, limit: i64, earliest: i64, latest: i64) -> i64 {
    let start = if requested < 0 { latest - limit } else { requested };
    start.max(earliest)
}

// ── Realtime consumer registry — Notify-based, same idiom as
// devtool-svc-redis's PubSubRegistry (see that file for the full rationale:
// sidecar-local registry keyed by an INTERNAL consumerId, separate from
// service_host.rs's own per-request-id Waiters). ─────────────────────────

#[derive(Default)]
struct ConsumerRegistry {
    inner: Mutex<HashMap<String, Arc<tokio::sync::Notify>>>,
}

static REGISTRY: OnceLock<ConsumerRegistry> = OnceLock::new();

fn registry() -> &'static ConsumerRegistry {
    REGISTRY.get_or_init(ConsumerRegistry::default)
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

// ── Method dispatch ───────────────────────────────────────────────────────────

async fn handle(method: &str, params: serde_json::Value) -> Result<serde_json::Value, String> {
    match method {
        "list-configs" => {
            drop_passwords()?;
            Ok(serde_json::to_value(load_configs()?).unwrap())
        }

        "save-config" => {
            let mut config: BrokerConfig = param(&params, "config")?;
            if config.id.is_empty() {
                config.id = Uuid::new_v4().to_string();
            }
            update_configs(|configs| match configs.iter_mut().find(|c| c.id == config.id) {
                Some(saved) => *saved = config.clone(),
                None => configs.push(config.clone()),
            })?;
            Ok(serde_json::to_value(config).unwrap())
        }

        "delete-config" => {
            let config_id: String = param(&params, "configId")?;
            update_configs(|configs| configs.retain(|c| c.id != config_id))?;
            Ok(serde_json::Value::Null)
        }

        "test-connection" => {
            let config_id: String = param(&params, "configId")?;
            let config = find_config(&config_id)?;
            // Opening it asks for the cluster's brokers, so success == connected.
            open_cluster(&config).await?;
            Ok(serde_json::Value::Null)
        }

        "list-topics" => {
            let config_id: String = param(&params, "configId")?;
            let config = find_config(&config_id)?;
            let mut topics: Vec<TopicSummary> = open_cluster(&config).await?.topics(None).await?
                .into_iter()
                .map(|t| TopicSummary {
                    partition_count: t.partitions.len() as i32,
                    replication_factor: t.replication_factor(),
                    name: t.name,
                })
                .collect();
            topics.sort_by(|a, b| a.name.cmp(&b.name));
            Ok(serde_json::to_value(topics).unwrap())
        }

        "topic-details" => {
            let config_id: String = param(&params, "configId")?;
            let topic: String = param(&params, "topic")?;
            let config = find_config(&config_id)?;
            let mut cluster = open_cluster(&config).await?;
            let meta = cluster.topic(&topic).await?;

            let wanted: Vec<(TopicPartition, i32)> =
                meta.partitions.iter().map(|p| ((topic.clone(), p.id), p.leader)).collect();
            let earliest = cluster.offsets(&wanted, EARLIEST).await;
            let latest = cluster.offsets(&wanted, LATEST).await;

            let partitions = meta.partitions.iter().map(|p| {
                let key = (topic.clone(), p.id);
                PartitionInfo {
                    id: p.id,
                    leader: p.leader,
                    earliest_offset: *earliest[&key].as_ref().unwrap_or(&-1),
                    latest_offset: *latest[&key].as_ref().unwrap_or(&-1),
                }
            }).collect();

            Ok(serde_json::to_value(TopicDetails {
                partitions,
                replication_factor: meta.replication_factor(),
                warnings: cluster::describe_failures(&latest),
                name: topic,
            }).unwrap())
        }

        "topic-consumer-groups" => {
            let config_id: String = param(&params, "configId")?;
            let topic: String = param(&params, "topic")?;
            let config = find_config(&config_id)?;
            let mut cluster = open_cluster(&config).await?;
            let meta = cluster.topic(&topic).await?;

            let wanted: Vec<(TopicPartition, i32)> =
                meta.partitions.iter().map(|p| ((topic.clone(), p.id), p.leader)).collect();
            let latest = cluster.offsets(&wanted, LATEST).await;
            let partition_ids: Vec<i32> = meta.partitions.iter().map(|p| p.id).collect();

            let (groups, mut warnings) = cluster.groups().await?;
            warnings.extend(cluster::describe_failures(&latest));
            const MAX_GROUPS_SCANNED: usize = 500;
            if groups.len() > MAX_GROUPS_SCANNED {
                warnings.push(format!("Only the first {MAX_GROUPS_SCANNED} of {} groups were checked.", groups.len()));
            }
            let mut result: Vec<GroupLag> = Vec::new();
            for g in groups.iter().take(MAX_GROUPS_SCANNED) {
                match cluster.committed(g.coordinator, &g.id, Some((&topic, &partition_ids))).await {
                    Ok(committed) => result.extend(committed.into_iter().map(|(key, committed_offset)| GroupLag {
                        group_id: g.id.clone(),
                        partition: key.1,
                        committed_offset,
                        lag: lag(latest.get(&key).and_then(|o| o.as_ref().ok()).copied().unwrap_or(-1), committed_offset),
                    })),
                    Err(e) => warnings.push(e),
                }
            }
            result.sort_by(|a, b| a.group_id.cmp(&b.group_id).then(a.partition.cmp(&b.partition)));
            Ok(serde_json::to_value(GroupList { groups: result, warnings }).unwrap())
        }

        "topic-configs" => {
            let config_id: String = param(&params, "configId")?;
            let topic: String = param(&params, "topic")?;
            let config = find_config(&config_id)?;
            let configs: Vec<TopicConfig> = open_cluster(&config).await?.topic_configs(&topic).await?
                .into_iter()
                .map(|(name, value)| TopicConfig { name, value })
                .collect();
            Ok(serde_json::to_value(configs).unwrap())
        }

        "create-topic" => {
            let config_id: String = param(&params, "configId")?;
            let name: String = param(&params, "name")?;
            let num_partitions: i32 = param(&params, "numPartitions")?;
            let replication_factor: i16 = param(&params, "replicationFactor")?;
            validate_create_topic(&name, num_partitions, replication_factor)?;
            let config = find_config(&config_id)?;
            let client = make_client(&config).await?;
            let controller = client.controller_client().map_err(|e| e.to_string())?;
            controller
                .create_topic(name, num_partitions, replication_factor, 5_000)
                .await
                .map_err(|e| e.to_string())?;
            Ok(serde_json::Value::Null)
        }

        "delete-topic" => {
            let config_id: String = param(&params, "configId")?;
            let name: String = param(&params, "name")?;
            let config = find_config(&config_id)?;
            let client = make_client(&config).await?;
            let controller = client.controller_client().map_err(|e| e.to_string())?;
            controller
                .delete_topic(name, 5_000)
                .await
                .map_err(|e| e.to_string())?;
            Ok(serde_json::Value::Null)
        }

        "list-groups" => {
            let config_id: String = param(&params, "configId")?;
            let config = find_config(&config_id)?;
            let mut cluster = open_cluster(&config).await?;
            let (mut groups, mut warnings) = cluster.groups().await?;
            cluster.load_states(&mut groups, &mut warnings).await;
            let groups: Vec<GroupSummary> = groups
                .into_iter()
                .map(|g| GroupSummary { group_id: g.id, state: g.state, protocol_type: g.protocol_type })
                .collect();
            Ok(serde_json::to_value(GroupList { groups, warnings }).unwrap())
        }

        "group-details" => {
            let config_id: String = param(&params, "configId")?;
            let group_id: String = param(&params, "groupId")?;
            let config = find_config(&config_id)?;
            let mut cluster = open_cluster(&config).await?;
            let coordinator = cluster.coordinator(&group_id).await?;
            let group = cluster.describe_group(coordinator, &group_id).await?;
            let committed = cluster.committed(coordinator, &group_id, None).await?;

            let mut topics: Vec<&str> = committed.iter().map(|((t, _), _)| t.as_str()).collect();
            topics.sort_unstable();
            topics.dedup();
            let leaders: HashMap<TopicPartition, i32> = cluster.topics(Some(&topics)).await?
                .into_iter()
                .flat_map(|t| {
                    let name = t.name;
                    t.partitions.into_iter().map(move |p| ((name.clone(), p.id), p.leader))
                })
                .collect();
            let wanted: Vec<(TopicPartition, i32)> = committed
                .iter()
                .map(|(key, _)| (key.clone(), leaders.get(key).copied().unwrap_or(-1)))
                .collect();
            let latest = cluster.offsets(&wanted, LATEST).await;

            let owners: HashMap<&TopicPartition, &cluster::Member> =
                group.members.iter().flat_map(|m| m.owned.iter().map(move |key| (key, m))).collect();
            let mut assignments: Vec<Assignment> = committed
                .into_iter()
                .map(|(key, committed_offset)| {
                    let owner = owners.get(&key);
                    Assignment {
                        lag: lag(*latest[&key].as_ref().unwrap_or(&-1), committed_offset),
                        committed_offset,
                        client_id: owner.map(|m| m.client_id.clone()),
                        client_host: owner.map(|m| m.client_host.clone()),
                        member_id: owner.map(|m| m.member_id.clone()),
                        topic: key.0,
                        partition: key.1,
                    }
                })
                .collect();
            assignments.sort_by(|a, b| a.topic.cmp(&b.topic).then(a.partition.cmp(&b.partition)));

            let warnings = cluster::describe_failures(&latest);
            let members: Vec<GroupMember> = group.members
                .into_iter()
                .map(|m| GroupMember { member_id: m.member_id, client_id: m.client_id, client_host: m.client_host })
                .collect();
            Ok(serde_json::to_value(GroupDetails {
                group_id,
                state: group.state,
                member_count: members.len() as i32,
                members,
                assignments,
                warnings,
            }).unwrap())
        }

        "produce" => {
            let config_id: String = param(&params, "configId")?;
            let topic: String = param(&params, "topic")?;
            // Chosen by the UI (partitioner.ts), which shows it before sending.
            let partition: i32 = param(&params, "partition")?;
            let key: Option<String> = opt_param(&params, "key");
            let value: String = param(&params, "value")?;
            let headers: Option<HashMap<String, String>> = opt_param(&params, "headers");

            let config = find_config(&config_id)?;
            let client = make_client(&config).await?;
            let pc = client
                .partition_client(topic.as_str(), partition, UnknownTopicHandling::Retry)
                .await
                .map_err(|e| e.to_string())?;

            let record_headers: std::collections::BTreeMap<String, Vec<u8>> = headers
                .unwrap_or_default()
                .into_iter()
                .map(|(k, v)| (k, v.into_bytes()))
                .collect();

            let record = Record {
                key: key.map(|k| k.into_bytes()),
                value: Some(value.into_bytes()),
                headers: record_headers,
                timestamp: Utc::now(),
            };
            let offsets = pc
                .produce(vec![record], Compression::NoCompression)
                .await
                .map_err(|e| e.to_string())?;

            let offset = offsets.into_iter().next().unwrap_or(-1);
            Ok(serde_json::to_value(ProduceResult { partition, offset }).unwrap())
        }

        "produce-batch" => {
            let config_id: String = param(&params, "configId")?;
            let topic: String = param(&params, "topic")?;
            // Chosen by the UI (partitioner.ts), which shows it before sending.
            let partition: i32 = param(&params, "partition")?;
            let records: Vec<BatchRecord> = param(&params, "records")?;

            if records.is_empty() {
                return Err("No records to produce".into());
            }
            const MAX_BATCH_RECORDS: usize = 10_000;
            if records.len() > MAX_BATCH_RECORDS {
                return Err(format!(
                    "Batch too large: {} records (max {MAX_BATCH_RECORDS} per send)",
                    records.len()
                ));
            }
            let config = find_config(&config_id)?;
            let client = make_client(&config).await?;
            let pc = client
                .partition_client(topic.as_str(), partition, UnknownTopicHandling::Retry)
                .await
                .map_err(|e| e.to_string())?;

            let recs: Vec<Record> = records
                .into_iter()
                .map(|r| Record {
                    key: r.key.map(|k| k.into_bytes()),
                    value: Some(r.value.into_bytes()),
                    headers: r.headers.into_iter().map(|(k, v)| (k, v.into_bytes())).collect(),
                    timestamp: Utc::now(),
                })
                .collect();

            let offsets = pc.produce(recs, Compression::NoCompression)
                .await
                .map_err(|e| e.to_string())?;
            Ok(serde_json::to_value(offsets).unwrap())
        }

        "fetch-messages" => {
            let config_id: String = param(&params, "configId")?;
            let topic: String = param(&params, "topic")?;
            let partition: i32 = param(&params, "partition")?;
            let offset: i64 = param(&params, "offset")?;
            let limit: i32 = param(&params, "limit")?;
            let start_timestamp: Option<i64> = opt_param(&params, "startTimestamp");

            const MAX_FETCH_MESSAGES: i32 = 100_000;
            let limit = limit.clamp(1, MAX_FETCH_MESSAGES);

            let config = find_config(&config_id)?;

            let resolved_from_ts = if let Some(ts_ms) = start_timestamp {
                let mut cluster = open_cluster(&config).await?;
                let key: TopicPartition = (topic.clone(), partition);
                let leader = cluster.topic(&topic).await?
                    .partitions
                    .iter()
                    .find(|p| p.id == partition)
                    .map(|p| p.leader)
                    .ok_or_else(|| format!("Topic '{topic}' has no partition {partition}"))?;
                match cluster.offsets(&[(key.clone(), leader)], ts_ms).await.remove(&key) {
                    Some(Err(e)) => return Err(e),
                    Some(Ok(o)) if o >= 0 => Some(o),
                    // Nothing that recent.
                    _ => return Ok(serde_json::to_value(Vec::<KafkaMessage>::new()).unwrap()),
                }
            } else {
                None
            };

            let client = make_client(&config).await?;
            let pc = client
                .partition_client(topic.as_str(), partition, UnknownTopicHandling::Retry)
                .await
                .map_err(|e| e.to_string())?;

            let start_offset = match resolved_from_ts {
                Some(o) => o,
                None => {
                    let earliest = pc.get_offset(OffsetAt::Earliest).await.map_err(|e| e.to_string())?;
                    let latest = pc.get_offset(OffsetAt::Latest).await.map_err(|e| e.to_string())?;
                    first_offset(offset, limit as i64, earliest, latest)
                }
            };

            let bytes_range = 1..10 * 1024 * 1024;
            let (records, _) = pc
                .fetch_records(start_offset, bytes_range, 1000)
                .await
                .map_err(|e| e.to_string())?;

            let messages: Vec<KafkaMessage> = records
                .into_iter()
                .take(limit as usize)
                .map(|ro| {
                    let key = ro.record.key.map(|b| {
                        String::from_utf8(b.clone()).unwrap_or_else(|_| format!("<binary {} bytes>", b.len()))
                    });
                    let value = ro.record.value.map(|b| {
                        String::from_utf8(b.clone()).unwrap_or_else(|_| format!("<binary {} bytes>", b.len()))
                    });
                    let headers = ro.record.headers
                        .into_iter()
                        .map(|(k, v)| (k, String::from_utf8(v.clone()).unwrap_or_else(|_| format!("<binary {} bytes>", v.len()))))
                        .collect();
                    KafkaMessage {
                        offset: ro.offset,
                        partition,
                        timestamp: ro.record.timestamp.to_rfc3339(),
                        key,
                        value,
                        headers,
                    }
                })
                .collect();

            Ok(serde_json::to_value(messages).unwrap())
        }

        // `consume-start` (STREAM) KHÔNG đi qua đây — xem `handle_consume_start`.

        "consume-stop" => {
            let consumer_id: String = param(&params, "consumerId")?;
            if let Some(notify) = registry().inner.lock().unwrap().remove(&consumer_id) {
                notify.notify_one();
            }
            Ok(serde_json::Value::Null)
        }

        other => Err(format!("method không hỗ trợ: \"{other}\"")),
    }
}

fn send_consume_error(tx: &mpsc::UnboundedSender<Response>, id: &str, message: impl Into<String>) {
    let _ = tx.send(Response::event(id.to_string(), serde_json::json!({ "type": "error", "errorMessage": message.into() })));
}

/// `consume-start` là method STREAM — xem file-level comment ở đầu file cho
/// hình dạng sự kiện. Port từ `kafka_consume_start` cũ, chỉ đổi cách phát sự
/// kiện (JSONL stream thay vì `tauri::ipc::Channel`) và cách trả `consumerId`
/// (sự kiện "started" đầu tiên thay vì giá trị trả về một-lần).
async fn handle_consume_start(id: String, params: serde_json::Value, tx: mpsc::UnboundedSender<Response>) {
    let config_id: String = match param(&params, "configId") {
        Ok(v) => v,
        Err(e) => { send_consume_error(&tx, &id, e); return; }
    };
    let topic: String = match param(&params, "topic") {
        Ok(v) => v,
        Err(e) => { send_consume_error(&tx, &id, e); return; }
    };
    let from: String = opt_param(&params, "from").unwrap_or_else(|| "latest".to_string());

    let config = match find_config(&config_id) {
        Ok(c) => c,
        Err(e) => { send_consume_error(&tx, &id, e); return; }
    };

    let meta = match open_cluster(&config).await {
        Ok(mut cluster) => cluster.topic(&topic).await,
        Err(e) => Err(e),
    };
    let partitions: Vec<i32> = match meta {
        Ok(m) => m.partitions.iter().map(|p| p.id).collect(),
        Err(e) => { send_consume_error(&tx, &id, e); return; }
    };
    if partitions.is_empty() {
        send_consume_error(&tx, &id, format!("Topic '{}' has no partitions", topic));
        return;
    }

    let client = match make_client(&config).await {
        Ok(c) => c,
        Err(e) => { send_consume_error(&tx, &id, e); return; }
    };
    let from_latest = from != "earliest";

    let consumer_id = Uuid::new_v4().to_string();
    let notify = Arc::new(tokio::sync::Notify::new());
    registry().inner.lock().unwrap().insert(consumer_id.clone(), notify.clone());

    if tx
        .send(Response::event(id.clone(), serde_json::json!({ "type": "started", "consumerId": consumer_id })))
        .is_err()
    {
        registry().inner.lock().unwrap().remove(&consumer_id);
        return;
    }

    tokio::spawn(async move {
        // Dropping `partitions` ends every partition's loop, so one signal
        // stops them all, also while they are still being set up.
        let mut loops = JoinSet::new();
        let client = Arc::new(client);
        for partition in partitions {
            let (client, topic, id, tx) = (client.clone(), topic.clone(), id.clone(), tx.clone());
            loops.spawn(async move { consume_partition(&client, &topic, partition, from_latest, &id, &tx).await });
        }
        tokio::select! {
            _ = notify.notified() => {}
            _ = async { while loops.join_next().await.is_some() {} } => {}
        }
        registry().inner.lock().unwrap().remove(&consumer_id);
    });
}

/// Sends every record of one partition until the task is dropped or nobody
/// reads the output any more. Connection errors are retried.
async fn consume_partition(
    client: &rskafka::client::Client,
    topic: &str,
    partition: i32,
    from_latest: bool,
    id: &str,
    tx: &mpsc::UnboundedSender<Response>,
) {
    const RETRY: std::time::Duration = std::time::Duration::from_millis(500);
    let pc = loop {
        match client.partition_client(topic, partition, UnknownTopicHandling::Retry).await {
            Ok(pc) => break pc,
            Err(_) => tokio::time::sleep(RETRY).await,
        }
    };
    let start = if from_latest { OffsetAt::Latest } else { OffsetAt::Earliest };
    let mut offset = loop {
        match pc.get_offset(start).await {
            Ok(offset) => break offset,
            Err(_) => tokio::time::sleep(RETRY).await,
        }
    };
    loop {
        match pc.fetch_records(offset, 1..(8 * 1024 * 1024), 1000).await {
            Ok((records, _high)) => {
                for ro in records {
                    offset = ro.offset + 1;
                    let (value, value_b64) = match ro.record.value {
                        Some(b) => (
                            String::from_utf8(b.clone()).ok(),
                            Some(base64::engine::general_purpose::STANDARD.encode(&b)),
                        ),
                        None => (None, None),
                    };
                    let key = ro.record.key.map(|b| {
                        String::from_utf8(b.clone())
                            .unwrap_or_else(|_| format!("<binary {} bytes>", b.len()))
                    });
                    let headers = ro
                        .record
                        .headers
                        .into_iter()
                        .map(|(k, v)| {
                            (
                                k,
                                String::from_utf8(v.clone())
                                    .unwrap_or_else(|_| format!("<binary {} bytes>", v.len())),
                            )
                        })
                        .collect();
                    let msg = KafkaConsumedMessage {
                        partition,
                        offset: ro.offset,
                        timestamp: ro.record.timestamp.to_rfc3339(),
                        key,
                        value,
                        value_b64,
                        headers,
                    };
                    if tx.send(Response::event(id.to_string(), serde_json::json!({ "type": "message", "message": msg }))).is_err() {
                        return; // writer task đã thoát — không còn ai đọc phản hồi
                    }
                }
            }
            // The records were deleted before they could be read, or the topic
            // was made anew: go on with what is there.
            Err(ClientError::ServerError { protocol_error: ProtocolError::OffsetOutOfRange, .. }) => {
                match pc.get_offset(OffsetAt::Earliest).await {
                    Ok(earliest) => offset = earliest,
                    Err(_) => tokio::time::sleep(RETRY).await,
                }
            }
            Err(_) => tokio::time::sleep(RETRY).await,
        }
    }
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
}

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
    if req.method == "consume-start" {
        handle_consume_start(req.id, req.params, tx.clone()).await;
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

    // ── parse_brokers ──────────────────────────────────────────────────────
    #[test]
    fn parse_brokers_handles_whitespace_and_empties() {
        assert_eq!(parse_brokers("localhost:9092"), vec!["localhost:9092"]);
        assert_eq!(parse_brokers("a:1, b:2 , c:3"), vec!["a:1", "b:2", "c:3"]);
        assert_eq!(parse_brokers("  ,  , a:1 ,"), vec!["a:1"]);
        assert!(parse_brokers("").is_empty());
        assert!(parse_brokers("   ").is_empty());
        assert!(parse_brokers(",,,").is_empty());
    }

    // ── validate_create_topic ──────────────────────────────────────────────
    #[test]
    fn validate_create_topic_accepts_sane_input() {
        assert!(validate_create_topic("orders", 3, 1).is_ok());
        assert!(validate_create_topic("t", 1, 1).is_ok());
        assert!(validate_create_topic("t", 10_000, 3).is_ok());
    }

    #[test]
    fn validate_create_topic_rejects_bad_input() {
        assert!(validate_create_topic("", 1, 1).is_err());
        assert!(validate_create_topic("   ", 1, 1).is_err());
        assert!(validate_create_topic("t", 0, 1).is_err());
        assert!(validate_create_topic("t", -1, 1).is_err());
        assert!(validate_create_topic("t", 10_001, 1).is_err());
        assert!(validate_create_topic("t", 3, 0).is_err());
        assert!(validate_create_topic("t", 3, -1).is_err());
    }

    // ── offsets ────────────────────────────────────────────────────────────
    #[test]
    fn reading_starts_at_records_that_still_exist() {
        // The last 50 of a topic that has kept only its last 10.
        assert_eq!(first_offset(-1, 50, 990, 1000), 990);
        assert_eq!(first_offset(-1, 50, 0, 1000), 950);
        assert_eq!(first_offset(-1, 50, 0, 20), 0);
        // From an offset that is gone.
        assert_eq!(first_offset(0, 50, 990, 1000), 990);
        assert_eq!(first_offset(995, 50, 990, 1000), 995);
    }

    #[test]
    fn lag_is_unknown_without_both_offsets() {
        assert_eq!(lag(10, 7), 3);
        assert_eq!(lag(-1, 7), -1);
    }

    // ── Test riêng cho phần hạ tầng chỉ có ở sidecar (không có trong kafka.rs) ─

    #[test]
    fn app_data_dir_bao_loi_ro_rang_khi_thieu_bien_moi_truong() {
        if std::env::var("DEVTOOL_SERVICE_DATA_DIR").is_err() {
            assert!(app_data_dir().unwrap_err().contains("DEVTOOL_SERVICE_DATA_DIR"));
        }
    }

    #[tokio::test]
    async fn listing_the_connections_takes_old_passwords_out_of_the_file() {
        let dir = std::env::temp_dir().join(format!("devtool-kafka-{}", Uuid::new_v4()));
        std::fs::create_dir_all(&dir).unwrap();
        let path = dir.join("brokers.json");
        let saved = serde_json::json!([
            { "id": "a", "name": "Prod", "bootstrapServers": "h:9092", "saslMechanism": "PLAIN", "saslUsername": "me", "saslPassword": "s3cret", "sslEnabled": false },
            { "id": "b", "name": "Local", "bootstrapServers": "localhost:9092", "saslMechanism": null, "saslUsername": null, "saslPassword": null, "sslEnabled": false }
        ]);
        std::fs::write(&path, saved.to_string()).unwrap();
        TEST_DATA_DIR.with(|d| *d.borrow_mut() = Some(dir.clone()));

        let list = handle("list-configs", serde_json::Value::Null).await.unwrap();
        assert_eq!(list.as_array().unwrap().len(), 2);
        assert_eq!(list[0]["saslUsername"], "me");
        let text = std::fs::read_to_string(&path).unwrap();
        assert!(!text.contains("s3cret") && text.contains("Prod") && text.contains("Local"), "{text}");
        assert!(!holds_password(&text));

        TEST_DATA_DIR.with(|d| *d.borrow_mut() = None);
        let _ = std::fs::remove_dir_all(&dir);
    }
}
