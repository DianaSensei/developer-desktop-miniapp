// The parts of the Kafka protocol that rskafka does not expose: cluster
// metadata, offsets of any partition, consumer groups and topic configs.
//
// Every broker only answers for what it owns: offsets come from a partition's
// leader, a group from its coordinator, and the list of groups from all
// brokers together. `Cluster` keeps one connection per broker and sends each
// request to the right one. What could not be answered comes back as an error
// or in a list of `warnings`, never as a silently shorter result.
//
// Request versions are the oldest ones Kafka 4 still accepts (KIP-896 dropped
// ListOffsets v0 and DescribeConfigs v0); all but DescribeConfigs v1 exist
// since 0.11, the oldest broker rskafka can fetch from.

use std::collections::{BTreeMap, HashMap};
use std::time::Duration;

use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::net::TcpStream;
use tokio::task::JoinSet;

const LIST_OFFSETS: i16 = 2;
const METADATA: i16 = 3;
const OFFSET_FETCH: i16 = 9;
const FIND_COORDINATOR: i16 = 10;
const DESCRIBE_GROUPS: i16 = 15;
const LIST_GROUPS: i16 = 16;
const API_VERSIONS: i16 = 18;
const DESCRIBE_CONFIGS: i16 = 32;

pub const LATEST: i64 = -1;
pub const EARLIEST: i64 = -2;

pub type TopicPartition = (String, i32);

/// What a broker says when it answers with an error code.
fn error_text(code: i16) -> String {
    let text = match code {
        1 => "offset out of range",
        3 => "unknown topic or partition",
        5 => "no leader available",
        6 => "the broker is no longer the leader",
        7 => "request timed out",
        14 => "the group coordinator is loading",
        15 => "the group coordinator is not available",
        16 => "the broker is not the group's coordinator",
        29 => "not authorized for this topic",
        30 => "not authorized for this group",
        31 => "not authorized for this cluster",
        35 => "unsupported request version",
        _ => return format!("Kafka error code {code}"),
    };
    text.to_string()
}

fn check(code: i16) -> Result<(), String> {
    if code == 0 { Ok(()) } else { Err(error_text(code)) }
}

#[derive(Debug, Clone, PartialEq)]
pub struct Broker {
    pub id: i32,
    pub addr: String,
}

#[derive(Debug, Clone, PartialEq)]
pub struct Partition {
    pub id: i32,
    /// -1 when the partition has no leader right now.
    pub leader: i32,
    pub replicas: usize,
}

#[derive(Debug, Clone, PartialEq)]
pub struct Topic {
    pub name: String,
    pub error: i16,
    pub partitions: Vec<Partition>,
}

impl Topic {
    pub fn replication_factor(&self) -> i32 {
        self.partitions.first().map_or(0, |p| p.replicas as i32)
    }
}

#[derive(Debug, Clone, PartialEq)]
pub struct Group {
    pub id: String,
    pub protocol_type: String,
    pub state: String,
    /// The broker that listed it, which is its coordinator.
    pub coordinator: i32,
}

#[derive(Debug, Clone, PartialEq)]
pub struct Member {
    pub member_id: String,
    pub client_id: String,
    pub client_host: String,
    /// The partitions it is assigned.
    pub owned: Vec<TopicPartition>,
}

#[derive(Debug, Clone, PartialEq)]
pub struct GroupDescription {
    pub id: String,
    pub state: String,
    pub members: Vec<Member>,
}

/// A request to one broker: api key, version and body.
type Call = (i16, i16, Vec<u8>);

pub struct Cluster {
    brokers: Vec<Broker>,
    /// The broker the first connection goes to; answers what any broker can.
    any: i32,
    connections: HashMap<i32, TcpStream>,
}

impl Cluster {
    /// Connects to the first address that speaks the Kafka protocol, so that
    /// other ports (e.g. ZooKeeper) are skipped instead of failing later.
    pub async fn open(addresses: &[String]) -> Result<Self, String> {
        if addresses.is_empty() {
            return Err("No broker addresses specified".to_string());
        }
        let mut errors: Vec<String> = Vec::new();
        for addr in addresses {
            let probe = async {
                let mut stream = connect(addr).await?;
                // No topics: the list of brokers is all that is needed.
                let resp = send_request(&mut stream, METADATA, 4, &encode_metadata(Some(&[]))).await
                    .map_err(|e| format!("{e} (not a Kafka broker?)"))?;
                let (brokers, _) = decode_metadata(&resp).map_err(|e| format!("{e} (not a Kafka broker?)"))?;
                Ok::<_, String>((stream, brokers))
            };
            match probe.await {
                Ok((stream, brokers)) => return Ok(Self::with(addr, stream, brokers)),
                Err(e) => errors.push(format!("{addr}: {e}")),
            }
        }
        Err(format!(
            "Could not reach any Kafka broker. Tried: {}. \
             Make sure bootstrap servers contains only Kafka broker ports, not ZooKeeper.",
            errors.join("; ")
        ))
    }

    fn with(addr: &str, stream: TcpStream, mut brokers: Vec<Broker>) -> Self {
        // A single broker is the one we are talking to, whatever address it
        // advertises (behind Docker or a tunnel that is often unreachable).
        let any = match brokers.as_slice() {
            [only] => only.id,
            _ => brokers.iter().find(|b| b.addr == addr).map_or(-1, |b| b.id),
        };
        if any == -1 {
            // Not one of the advertised addresses, e.g. a load balancer.
            brokers.push(Broker { id: -1, addr: addr.to_string() });
        }
        Self { brokers, any, connections: HashMap::from([(any, stream)]) }
    }

    fn address(&self, broker: i32) -> String {
        self.brokers.iter().find(|b| b.id == broker).map(|b| b.addr.clone()).unwrap_or_default()
    }

    /// The brokers of the cluster, without the stand-in for a load balancer.
    fn members(&self) -> Vec<i32> {
        self.brokers.iter().map(|b| b.id).filter(|id| *id != -1).collect()
    }

    /// Sends one request to each broker given, all at the same time, so that a
    /// broker that is down holds up nothing but its own answer.
    async fn call_each(&mut self, calls: Vec<(i32, Call)>) -> BTreeMap<i32, Result<Vec<u8>, String>> {
        let mut tasks = JoinSet::new();
        for (broker, (key, version, body)) in calls {
            let open = self.connections.remove(&broker);
            let addr = self.address(broker);
            tasks.spawn(async move {
                let result = async {
                    if addr.is_empty() {
                        return Err(format!("broker {broker} is not in the cluster"));
                    }
                    let mut stream = match open {
                        Some(stream) => stream,
                        None => connect(&addr).await?,
                    };
                    let resp = send_request(&mut stream, key, version, &body)
                        .await
                        .map_err(|e| format!("broker {addr}: {e}"))?;
                    Ok((stream, resp))
                };
                (broker, result.await)
            });
        }
        let mut answers = BTreeMap::new();
        while let Some(done) = tasks.join_next().await {
            let Ok((broker, result)) = done else { continue };
            // A failed connection is not reused: it may hold half an answer.
            answers.insert(broker, result.map(|(stream, resp)| {
                self.connections.insert(broker, stream);
                resp
            }));
        }
        answers
    }

    async fn call(&mut self, broker: i32, key: i16, version: i16, body: Vec<u8>) -> Result<Vec<u8>, String> {
        self.call_each(vec![(broker, (key, version, body))])
            .await
            .remove(&broker)
            .unwrap_or_else(|| Err("the request was interrupted".into()))
    }

    /// Topics by name, or all of them. Never creates a topic.
    pub async fn topics(&mut self, names: Option<&[&str]>) -> Result<Vec<Topic>, String> {
        let resp = self.call(self.any, METADATA, 4, encode_metadata(names)).await?;
        decode_metadata(&resp).map(|(_, topics)| topics)
    }

    pub async fn topic(&mut self, name: &str) -> Result<Topic, String> {
        let topic = self.topics(Some(&[name])).await?.into_iter().find(|t| t.name == name);
        match topic {
            None => Err(format!("Topic '{name}' not found")),
            Some(t) if t.error == 3 => Err(format!("Topic '{name}' not found")),
            Some(t) if t.error != 0 && t.partitions.is_empty() => Err(format!("Topic '{name}': {}", error_text(t.error))),
            Some(t) => Ok(t),
        }
    }

    /// The offset of the first record at or after `timestamp` (or `LATEST` /
    /// `EARLIEST`) in each partition, asked of the partition's leader. The
    /// answer is -1 when there is no such record.
    pub async fn offsets(&mut self, wanted: &[(TopicPartition, i32)], timestamp: i64) -> HashMap<TopicPartition, Result<i64, String>> {
        let mut by_leader: BTreeMap<i32, BTreeMap<&str, Vec<i32>>> = BTreeMap::new();
        let mut result = HashMap::new();
        for ((topic, partition), leader) in wanted {
            if *leader < 0 {
                result.insert((topic.clone(), *partition), Err(error_text(5)));
            } else {
                by_leader.entry(*leader).or_default().entry(topic.as_str()).or_default().push(*partition);
            }
        }
        let calls = by_leader.iter().map(|(b, topics)| (*b, (LIST_OFFSETS, 1, encode_list_offsets(topics, timestamp)))).collect();
        for (broker, answer) in self.call_each(calls).await {
            match answer.and_then(|resp| decode_list_offsets(&resp)) {
                Ok(offsets) => result.extend(offsets),
                Err(e) => for (topic, partitions) in &by_leader[&broker] {
                    for p in partitions {
                        result.insert((topic.to_string(), *p), Err(e.clone()));
                    }
                },
            }
        }
        for (key, _) in wanted {
            result.entry(key.clone()).or_insert_with(|| Err("the broker did not answer for it".into()));
        }
        result
    }

    /// All groups, and a warning for each broker that could not list its own.
    pub async fn groups(&mut self) -> Result<(Vec<Group>, Vec<String>), String> {
        let calls = self.members().into_iter().map(|b| (b, (LIST_GROUPS, 0, Vec::new()))).collect();
        let (mut groups, mut warnings, mut answered) = (Vec::new(), Vec::new(), false);
        for (broker, answer) in self.call_each(calls).await {
            match answer.and_then(|resp| decode_list_groups(&resp, broker)) {
                Ok(found) => {
                    groups.extend(found);
                    answered = true;
                }
                Err(e) => warnings.push(format!("Groups of broker {broker} are missing: {e}")),
            }
        }
        if !answered {
            return Err(warnings.join("; "));
        }
        groups.sort_by(|a: &Group, b| a.id.cmp(&b.id));
        Ok((groups, warnings))
    }

    /// Fills in the state of each group.
    pub async fn load_states(&mut self, groups: &mut [Group], warnings: &mut Vec<String>) {
        let mut by_broker: BTreeMap<i32, Vec<&str>> = BTreeMap::new();
        for g in groups.iter() {
            by_broker.entry(g.coordinator).or_default().push(&g.id);
        }
        let calls = by_broker.iter().map(|(b, ids)| (*b, (DESCRIBE_GROUPS, 0, encode_strings(ids)))).collect();
        let mut states = HashMap::new();
        for (broker, answer) in self.call_each(calls).await {
            match answer.and_then(|resp| decode_describe_groups(&resp)) {
                Ok(described) => states.extend(described.into_iter().filter_map(|(id, d)| Some((id, d.ok()?.state)))),
                Err(e) => warnings.push(format!("States of the groups of broker {broker} are missing: {e}")),
            }
        }
        for g in groups {
            g.state = states.remove(&g.id).unwrap_or_default();
        }
    }

    pub async fn coordinator(&mut self, group: &str) -> Result<i32, String> {
        let mut body = Vec::new();
        enc_str(&mut body, group);
        // The first use of groups on a new cluster creates the offsets topic.
        for _ in 0..5 {
            let resp = self.call(self.any, FIND_COORDINATOR, 0, body.clone()).await?;
            match decode_coordinator(&resp)? {
                Ok(broker) => {
                    let id = broker.id;
                    if !self.brokers.iter().any(|b| b.id == id) {
                        self.brokers.push(broker);
                    }
                    return Ok(id);
                }
                Err(14 | 15) => tokio::time::sleep(Duration::from_millis(300)).await,
                Err(code) => return Err(format!("Group '{group}': {}", error_text(code))),
            }
        }
        Err(format!("Group '{group}': {}", error_text(15)))
    }

    pub async fn describe_group(&mut self, coordinator: i32, group: &str) -> Result<GroupDescription, String> {
        let resp = self.call(coordinator, DESCRIBE_GROUPS, 0, encode_strings(&[group])).await?;
        decode_describe_groups(&resp)?
            .into_iter()
            .find(|(id, _)| id == group)
            .map_or_else(|| Err("not in the answer".into()), |(_, d)| d)
            .map_err(|e: String| format!("Group '{group}': {e}"))
    }

    /// The offsets a group has committed, for one topic's partitions or for
    /// everything it ever read.
    pub async fn committed(&mut self, coordinator: i32, group: &str, only: Option<(&str, &[i32])>) -> Result<Vec<(TopicPartition, i64)>, String> {
        let mut body = Vec::new();
        enc_str(&mut body, group);
        match only {
            None => enc_i32(&mut body, -1),
            Some((topic, partitions)) => {
                enc_i32(&mut body, 1);
                enc_str(&mut body, topic);
                enc_i32s(&mut body, partitions);
            }
        }
        let resp = self.call(coordinator, OFFSET_FETCH, 2, body).await?;
        decode_offset_fetch(&resp).map_err(|e| format!("Group '{group}': {e}"))
    }

    pub async fn topic_configs(&mut self, topic: &str) -> Result<Vec<(String, Option<String>)>, String> {
        // Kafka 1.0 and older only know v0, Kafka 4 only v1 and up.
        let resp = self.call(self.any, API_VERSIONS, 0, Vec::new()).await?;
        let version = decode_max_version(&resp, DESCRIBE_CONFIGS)?.min(1);
        let resp = self.call(self.any, DESCRIBE_CONFIGS, version, encode_describe_configs(topic, version)).await?;
        let mut configs = decode_describe_configs(&resp, version)?;
        configs.sort();
        Ok(configs)
    }
}

/// One line per reason, naming the partitions it applies to.
pub fn describe_failures(offsets: &HashMap<TopicPartition, Result<i64, String>>) -> Vec<String> {
    let mut by_reason: BTreeMap<(&str, &str), Vec<i32>> = BTreeMap::new();
    for ((topic, partition), offset) in offsets {
        if let Err(e) = offset {
            by_reason.entry((topic, e)).or_default().push(*partition);
        }
    }
    by_reason
        .into_iter()
        .map(|((topic, reason), mut partitions)| {
            partitions.sort_unstable();
            let list: Vec<String> = partitions.iter().map(i32::to_string).collect();
            format!("No offsets for {topic}, partition {}: {reason}", list.join(", "))
        })
        .collect()
}

// ── Connections ──────────────────────────────────────────────────────────────

async fn connect(addr: &str) -> Result<TcpStream, String> {
    tokio::time::timeout(Duration::from_secs(5), TcpStream::connect(addr))
        .await
        .map_err(|_| format!("Timeout connecting to {addr}"))?
        .map_err(|e| format!("Failed to connect to {addr}: {e}"))
}

/// Sends a request and waits for its answer, without the correlation id.
async fn send_request(
    stream: &mut TcpStream,
    api_key: i16,
    api_version: i16,
    body: &[u8],
) -> Result<Vec<u8>, String> {
    let client_id = b"devtool";
    let mut msg = Vec::new();
    msg.extend_from_slice(&api_key.to_be_bytes());
    msg.extend_from_slice(&api_version.to_be_bytes());
    // Correlation id: one request at a time per connection, so any will do.
    msg.extend_from_slice(&1i32.to_be_bytes());
    msg.extend_from_slice(&(client_id.len() as i16).to_be_bytes());
    msg.extend_from_slice(client_id);
    msg.extend_from_slice(body);

    const WRITE_TIMEOUT: Duration = Duration::from_secs(30);
    const READ_TIMEOUT: Duration = Duration::from_secs(30);

    // Wrap writes in a timeout too — a half-open / wedged socket would otherwise
    // let write_all block indefinitely and hang the command.
    let size = msg.len() as i32;
    tokio::time::timeout(WRITE_TIMEOUT, stream.write_all(&size.to_be_bytes()))
        .await
        .map_err(|_| "Kafka write timed out (30 s)".to_string())?
        .map_err(|e| e.to_string())?;
    tokio::time::timeout(WRITE_TIMEOUT, stream.write_all(&msg))
        .await
        .map_err(|_| "Kafka write timed out (30 s)".to_string())?
        .map_err(|e| e.to_string())?;

    let mut size_buf = [0u8; 4];
    tokio::time::timeout(READ_TIMEOUT, stream.read_exact(&mut size_buf))
        .await
        .map_err(|_| "Kafka read timed out (30 s)".to_string())?
        .map_err(|e| e.to_string())?;
    let rlen = i32::from_be_bytes(size_buf);
    // The length comes straight off the socket. Validate it before allocating:
    // a non-Kafka server (e.g. an HTTP/TLS port reached by a typo in
    // bootstrap_servers) or a malicious peer could otherwise send a huge or
    // negative size and trigger a multi-GB allocation → OOM crash. A response
    // must also be at least 4 bytes to contain the correlation id we skip below.
    const MAX_RESPONSE_BYTES: i32 = 64 * 1024 * 1024; // 64 MB — ample for metadata/offsets/groups/configs
    if rlen < 4 || rlen > MAX_RESPONSE_BYTES {
        return Err(format!(
            "Invalid Kafka response size ({rlen} bytes) — is this a Kafka broker port?"
        ));
    }
    let mut resp = vec![0u8; rlen as usize];
    tokio::time::timeout(READ_TIMEOUT, stream.read_exact(&mut resp))
        .await
        .map_err(|_| "Kafka read timed out (30 s)".to_string())?
        .map_err(|e| e.to_string())?;
    // skip correlation_id (4 bytes)
    Ok(resp[4..].to_vec())
}

// ── Encoding ─────────────────────────────────────────────────────────────────

struct Dec<'a> {
    data: &'a [u8],
    pos: usize,
}

impl<'a> Dec<'a> {
    fn new(data: &'a [u8]) -> Self {
        Self { data, pos: 0 }
    }

    fn i16(&mut self) -> Result<i16, String> {
        self.ensure(2)?;
        let v = i16::from_be_bytes(self.data[self.pos..self.pos + 2].try_into().unwrap());
        self.pos += 2;
        Ok(v)
    }

    fn i32(&mut self) -> Result<i32, String> {
        self.ensure(4)?;
        let v = i32::from_be_bytes(self.data[self.pos..self.pos + 4].try_into().unwrap());
        self.pos += 4;
        Ok(v)
    }

    fn i64(&mut self) -> Result<i64, String> {
        self.ensure(8)?;
        let v = i64::from_be_bytes(self.data[self.pos..self.pos + 8].try_into().unwrap());
        self.pos += 8;
        Ok(v)
    }

    fn str(&mut self) -> Result<String, String> {
        let len = self.i16()?;
        if len < 0 {
            return Ok(String::new());
        }
        let len = len as usize;
        self.ensure(len)?;
        let s = String::from_utf8_lossy(&self.data[self.pos..self.pos + len]).to_string();
        self.pos += len;
        Ok(s)
    }

    fn bytes(&mut self) -> Result<Vec<u8>, String> {
        let len = self.i32()?;
        if len < 0 {
            return Ok(vec![]);
        }
        let len = len as usize;
        self.ensure(len)?;
        let b = self.data[self.pos..self.pos + len].to_vec();
        self.pos += len;
        Ok(b)
    }

    fn array<T, F: FnMut(&mut Dec) -> Result<T, String>>(&mut self, mut f: F) -> Result<Vec<T>, String> {
        let count = self.i32()?;
        if count < 0 {
            return Ok(vec![]);
        }
        // Reject impossible counts before iterating. Every array element occupies
        // at least one byte on the wire, so a count larger than the bytes left in
        // the buffer is malformed — bail instead of spinning the loop (and
        // pre-sizing a huge Vec) on a bogus/hostile length.
        let count = count as usize;
        if count > self.data.len() - self.pos {
            return Err(format!(
                "Decode array count ({}) exceeds remaining buffer ({} bytes)",
                count,
                self.data.len() - self.pos
            ));
        }
        let mut out = Vec::with_capacity(count);
        for _ in 0..count {
            out.push(f(self)?);
        }
        Ok(out)
    }

    fn nullable_str(&mut self) -> Result<Option<String>, String> {
        let len = self.i16()?;
        if len < 0 { return Ok(None); }
        let len = len as usize;
        self.ensure(len)?;
        let s = String::from_utf8_lossy(&self.data[self.pos..self.pos + len]).to_string();
        self.pos += len;
        Ok(Some(s))
    }

    fn skip(&mut self, n: usize) -> Result<(), String> {
        self.ensure(n)?;
        self.pos += n;
        Ok(())
    }

    fn ensure(&self, n: usize) -> Result<(), String> {
        if self.pos + n > self.data.len() {
            Err(format!("Decode buffer too short (need {} at pos {})", n, self.pos))
        } else {
            Ok(())
        }
    }
}

fn enc_str(buf: &mut Vec<u8>, s: &str) {
    buf.extend_from_slice(&(s.len() as i16).to_be_bytes());
    buf.extend_from_slice(s.as_bytes());
}

fn enc_i32(buf: &mut Vec<u8>, v: i32) {
    buf.extend_from_slice(&v.to_be_bytes());
}

fn enc_i64(buf: &mut Vec<u8>, v: i64) {
    buf.extend_from_slice(&v.to_be_bytes());
}

fn enc_i32s(buf: &mut Vec<u8>, values: &[i32]) {
    enc_i32(buf, values.len() as i32);
    for v in values {
        enc_i32(buf, *v);
    }
}

fn encode_strings(values: &[&str]) -> Vec<u8> {
    let mut buf = Vec::new();
    enc_i32(&mut buf, values.len() as i32);
    for v in values {
        enc_str(&mut buf, v);
    }
    buf
}

// ── Requests and answers ─────────────────────────────────────────────────────

// Metadata v4, the first with a flag against creating the topics asked for.
// `None` asks for all topics, an empty list for none.
fn encode_metadata(topics: Option<&[&str]>) -> Vec<u8> {
    let mut body = topics.map_or_else(|| (-1i32).to_be_bytes().to_vec(), encode_strings);
    body.push(0); // allow_auto_topic_creation
    body
}

fn decode_metadata(resp: &[u8]) -> Result<(Vec<Broker>, Vec<Topic>), String> {
    let mut d = Dec::new(resp);
    d.i32()?; // throttle_time_ms
    let brokers = d.array(|d| {
        let id = d.i32()?;
        let host = d.str()?;
        let port = d.i32()?;
        d.str()?; // rack
        Ok(Broker { id, addr: join_host_port(&host, port) })
    })?;
    d.str()?; // cluster_id
    d.i32()?; // controller_id
    let topics = d.array(|d| {
        let error = d.i16()?;
        let name = d.str()?;
        d.skip(1)?; // is_internal
        let mut partitions = d.array(|d| {
            d.i16()?; // error, e.g. a replica that is down; the leader says enough
            let id = d.i32()?;
            let leader = d.i32()?;
            let replicas = d.array(|d| d.i32())?.len();
            d.array(|d| d.i32())?; // in-sync replicas
            Ok(Partition { id, leader, replicas })
        })?;
        partitions.sort_by_key(|p| p.id);
        Ok(Topic { name, error, partitions })
    })?;
    Ok((brokers, topics))
}

fn join_host_port(host: &str, port: i32) -> String {
    if host.contains(':') { format!("[{host}]:{port}") } else { format!("{host}:{port}") }
}

// ListOffsets v1
fn encode_list_offsets(topics: &BTreeMap<&str, Vec<i32>>, timestamp: i64) -> Vec<u8> {
    let mut body = Vec::new();
    enc_i32(&mut body, -1); // replica_id: a client
    enc_i32(&mut body, topics.len() as i32);
    for (topic, partitions) in topics {
        enc_str(&mut body, topic);
        enc_i32(&mut body, partitions.len() as i32);
        for p in partitions {
            enc_i32(&mut body, *p);
            enc_i64(&mut body, timestamp);
        }
    }
    body
}

fn decode_list_offsets(resp: &[u8]) -> Result<HashMap<TopicPartition, Result<i64, String>>, String> {
    let mut result = HashMap::new();
    Dec::new(resp).array(|d| {
        let topic = d.str()?;
        d.array(|d| {
            let partition = d.i32()?;
            let error = d.i16()?;
            d.i64()?; // timestamp
            let offset = d.i64()?;
            result.insert((topic.clone(), partition), check(error).map(|()| offset));
            Ok(())
        })
    })?;
    Ok(result)
}

// ListGroups v0
fn decode_list_groups(resp: &[u8], coordinator: i32) -> Result<Vec<Group>, String> {
    let mut d = Dec::new(resp);
    check(d.i16()?)?;
    d.array(|d| Ok(Group { id: d.str()?, protocol_type: d.str()?, state: String::new(), coordinator }))
}

// FindCoordinator v0; the inner error is Kafka's error code.
fn decode_coordinator(resp: &[u8]) -> Result<Result<Broker, i16>, String> {
    let mut d = Dec::new(resp);
    let error = d.i16()?;
    if error != 0 {
        return Ok(Err(error));
    }
    let id = d.i32()?;
    let host = d.str()?;
    Ok(Ok(Broker { id, addr: join_host_port(&host, d.i32()?) }))
}

// DescribeGroups v0
type Described = Vec<(String, Result<GroupDescription, String>)>;

fn decode_describe_groups(resp: &[u8]) -> Result<Described, String> {
    Dec::new(resp).array(|d| {
        let error = d.i16()?;
        let id = d.str()?;
        let state = d.str()?;
        d.str()?; // protocol_type
        d.str()?; // protocol
        let members = d.array(|d| {
            let member_id = d.str()?;
            let client_id = d.str()?;
            let client_host = d.str()?;
            d.bytes()?; // metadata
            let owned = parse_member_assignment(&d.bytes()?);
            Ok(Member { member_id, client_id, client_host, owned })
        })?;
        Ok((id.clone(), check(error).map(|()| GroupDescription { id, state, members })))
    })
}

// Decode the consumer-protocol member_assignment blob:
//   Version: int16
//   Assignment: [ Topic: string, Partitions: [int32] ]
//   UserData: bytes
// Returns the (topic, partition) pairs owned by the member. Tolerant of
// non-consumer protocols / malformed data — returns what it could parse.
fn parse_member_assignment(bytes: &[u8]) -> Vec<(String, i32)> {
    if bytes.is_empty() {
        return Vec::new();
    }
    let mut d = Dec::new(bytes);
    if d.i16().is_err() {
        return Vec::new();
    }
    let mut owned = Vec::new();
    let topics = d.array(|d| {
        let topic = d.str()?;
        let parts = d.array(|d| d.i32())?;
        Ok((topic, parts))
    });
    if let Ok(topics) = topics {
        for (topic, parts) in topics {
            for p in parts {
                owned.push((topic.clone(), p));
            }
        }
    }
    owned
}

// OffsetFetch v2
fn decode_offset_fetch(resp: &[u8]) -> Result<Vec<(TopicPartition, i64)>, String> {
    let mut d = Dec::new(resp);
    let mut result = Vec::new();
    let mut failed = Ok(());
    d.array(|d| {
        let topic = d.str()?;
        d.array(|d| {
            let partition = d.i32()?;
            let offset = d.i64()?;
            d.str()?; // metadata
            let error = d.i16()?;
            if failed.is_ok() {
                failed = check(error);
            }
            // -1: nothing committed for this partition.
            if offset >= 0 {
                result.push(((topic.clone(), partition), offset));
            }
            Ok(())
        })
    })?;
    check(d.i16()?)?;
    failed.map(|()| result)
}

// ApiVersions v0
fn decode_max_version(resp: &[u8], api: i16) -> Result<i16, String> {
    let mut d = Dec::new(resp);
    check(d.i16()?)?;
    d.array(|d| Ok((d.i16()?, d.i16()?, d.i16()?)))?
        .into_iter()
        .find_map(|(key, _min, max)| (key == api).then_some(max))
        .ok_or_else(|| "This Kafka version is too old to list topic configs".to_string())
}

// DescribeConfigs v0 and v1
fn encode_describe_configs(topic: &str, version: i16) -> Vec<u8> {
    let mut body = Vec::new();
    enc_i32(&mut body, 1);
    body.push(2); // resource_type: topic
    enc_str(&mut body, topic);
    enc_i32(&mut body, -1); // all configs
    if version >= 1 {
        body.push(0); // include_synonyms
    }
    body
}

fn decode_describe_configs(resp: &[u8], version: i16) -> Result<Vec<(String, Option<String>)>, String> {
    let mut d = Dec::new(resp);
    d.i32()?; // throttle_time_ms
    let resources = d.array(|d| {
        let error = d.i16()?;
        let message = d.nullable_str()?;
        d.skip(1)?; // resource_type
        d.str()?; // resource_name
        let configs = d.array(|d| {
            let name = d.str()?;
            let value = d.nullable_str()?;
            d.skip(3)?; // read_only, is_default (v1: config_source), is_sensitive
            if version >= 1 {
                d.array(|d| {
                    d.str()?;
                    d.nullable_str()?;
                    d.skip(1)
                })?; // synonyms
            }
            Ok((name, value))
        })?;
        Ok(check(error).map(|()| configs).map_err(|e| message.filter(|m| !m.is_empty()).unwrap_or(e)))
    })?;
    resources.into_iter().next().unwrap_or_else(|| Err("The broker returned no configs".into()))
}

#[cfg(test)]
mod tests {
    use super::*;

    // ── encode/decode round-trips ──────────────────────────────────────────
    #[test]
    fn enc_str_round_trips_through_dec() {
        let mut buf = Vec::new();
        enc_str(&mut buf, "demo-events");
        let mut d = Dec::new(&buf);
        assert_eq!(d.str().unwrap(), "demo-events");
    }

    #[test]
    fn enc_i32_i64_round_trip() {
        let mut buf = Vec::new();
        enc_i32(&mut buf, -123);
        enc_i64(&mut buf, 9_000_000_000);
        let mut d = Dec::new(&buf);
        assert_eq!(d.i32().unwrap(), -123);
        assert_eq!(d.i64().unwrap(), 9_000_000_000);
    }

    // ── Dec primitives ─────────────────────────────────────────────────────
    #[test]
    fn dec_reads_fixed_width_big_endian() {
        let mut d = Dec::new(&[0x12, 0x34, 0x00, 0x00, 0x00, 0x2A]);
        assert_eq!(d.i16().unwrap(), 0x1234);
        assert_eq!(d.i32().unwrap(), 42);
    }

    #[test]
    fn dec_ensure_guards_short_buffers() {
        assert!(Dec::new(&[0x00]).i32().is_err());
        assert!(Dec::new(&[]).i16().is_err());
        // bytes() with a length longer than the remaining buffer must error.
        assert!(Dec::new(&[0, 0, 0, 5, b'a']).bytes().is_err());
    }

    #[test]
    fn dec_string_and_bytes() {
        // string: i16 len=3 then "abc"
        let mut d = Dec::new(&[0, 3, b'a', b'b', b'c']);
        assert_eq!(d.str().unwrap(), "abc");
        // bytes: i32 len=2 then 0xDE 0xAD
        let mut d = Dec::new(&[0, 0, 0, 2, 0xDE, 0xAD]);
        assert_eq!(d.bytes().unwrap(), vec![0xDE, 0xAD]);
    }

    #[test]
    fn dec_negative_lengths_are_null_like() {
        // i16 = -1 → empty string
        assert_eq!(Dec::new(&[0xFF, 0xFF]).str().unwrap(), "");
        // i16 = -1 → None for nullable_str
        assert_eq!(Dec::new(&[0xFF, 0xFF]).nullable_str().unwrap(), None);
        // i32 = -1 → empty Vec for bytes
        assert_eq!(Dec::new(&[0xFF, 0xFF, 0xFF, 0xFF]).bytes().unwrap(), Vec::<u8>::new());
    }

    #[test]
    fn dec_array_reads_each_element() {
        // count=2 then two i32 values 10, 20
        let bytes = [0, 0, 0, 2, 0, 0, 0, 10, 0, 0, 0, 20];
        let mut d = Dec::new(&bytes);
        let out = d.array(|d| d.i32()).unwrap();
        assert_eq!(out, vec![10, 20]);
    }

    #[test]
    fn dec_array_negative_count_is_empty() {
        let mut d = Dec::new(&[0xFF, 0xFF, 0xFF, 0xFF]);
        let out: Vec<i32> = d.array(|d| d.i32()).unwrap();
        assert!(out.is_empty());
    }

    #[test]
    fn dec_array_count_exceeding_buffer_is_rejected() {
        // count = 1000 but no element bytes follow → must error early, not spin.
        let mut d = Dec::new(&[0, 0, 0x03, 0xE8]);
        let res = d.array(|d| d.i32());
        assert!(res.is_err());
        assert!(res.unwrap_err().contains("exceeds remaining buffer"));
    }

    // ── parse_member_assignment ────────────────────────────────────────────
    fn build_assignment(topics: &[(&str, &[i32])]) -> Vec<u8> {
        let mut b = Vec::new();
        b.extend_from_slice(&0i16.to_be_bytes()); // version
        b.extend_from_slice(&(topics.len() as i32).to_be_bytes());
        for (topic, parts) in topics {
            enc_str(&mut b, topic);
            b.extend_from_slice(&(parts.len() as i32).to_be_bytes());
            for &p in *parts {
                b.extend_from_slice(&p.to_be_bytes());
            }
        }
        b.extend_from_slice(&0i32.to_be_bytes()); // userdata: empty bytes
        b
    }

    #[test]
    fn parse_member_assignment_decodes_owned_partitions() {
        let blob = build_assignment(&[("demo-events", &[0, 2]), ("orders", &[5])]);
        let owned = parse_member_assignment(&blob);
        assert_eq!(
            owned,
            vec![
                ("demo-events".to_string(), 0),
                ("demo-events".to_string(), 2),
                ("orders".to_string(), 5),
            ]
        );
    }

    #[test]
    fn parse_member_assignment_is_tolerant_of_empty_and_garbage() {
        assert!(parse_member_assignment(&[]).is_empty());
        // Only a version, no topic array → tolerated as empty, never panics.
        assert!(parse_member_assignment(&[0, 0]).is_empty());
        // Truncated topic array length → tolerated.
        assert!(parse_member_assignment(&[0, 0, 0, 0, 0, 5]).is_empty());
    }

    // ── A cluster of fake brokers ──────────────────────────────────────────

    struct Fake {
        addr: String,
        /// The api keys it was asked, in order.
        asked: std::sync::Arc<std::sync::Mutex<Vec<i16>>>,
    }

    /// A broker that answers each request with `answer(api key, version, body)`.
    async fn broker(answer: impl Fn(i16, i16, &[u8]) -> Vec<u8> + Send + Sync + 'static) -> Fake {
        let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
        let addr = listener.local_addr().unwrap().to_string();
        let asked = std::sync::Arc::new(std::sync::Mutex::new(Vec::new()));
        let (log, answer) = (asked.clone(), std::sync::Arc::new(answer));
        tokio::spawn(async move {
            while let Ok((mut stream, _)) = listener.accept().await {
                let (log, answer) = (log.clone(), answer.clone());
                tokio::spawn(async move {
                    while let Ok(size) = stream.read_i32().await {
                        let mut req = vec![0; size as usize];
                        stream.read_exact(&mut req).await.unwrap();
                        let mut d = Dec::new(&req);
                        let (key, version) = (d.i16().unwrap(), d.i16().unwrap());
                        d.i32().unwrap();
                        d.str().unwrap();
                        log.lock().unwrap().push(key);
                        let body = answer(key, version, &req[d.pos..]);
                        stream.write_i32(body.len() as i32 + 4).await.unwrap();
                        stream.write_i32(1).await.unwrap();
                        stream.write_all(&body).await.unwrap();
                    }
                });
            }
        });
        Fake { addr, asked }
    }

    fn i16s(buf: &mut Vec<u8>, v: i16) {
        buf.extend_from_slice(&v.to_be_bytes());
    }

    /// Topic "orders": partition n is led by the n-th broker, plus one
    /// partition without a leader.
    fn metadata(brokers: &[&str]) -> Vec<u8> {
        let mut b = Vec::new();
        enc_i32(&mut b, 0);
        enc_i32(&mut b, brokers.len() as i32);
        for (i, addr) in brokers.iter().enumerate() {
            let (host, port) = addr.rsplit_once(':').unwrap();
            enc_i32(&mut b, i as i32 + 1);
            enc_str(&mut b, host);
            enc_i32(&mut b, port.parse().unwrap());
            i16s(&mut b, -1); // rack
        }
        i16s(&mut b, -1); // cluster_id
        enc_i32(&mut b, 1);
        enc_i32(&mut b, 1);
        i16s(&mut b, 0);
        enc_str(&mut b, "orders");
        b.push(0);
        enc_i32(&mut b, brokers.len() as i32 + 1);
        for p in 0..=brokers.len() as i32 {
            let leader = if p < brokers.len() as i32 { p + 1 } else { -1 };
            i16s(&mut b, if leader < 0 { 5 } else { 0 });
            enc_i32(&mut b, p);
            enc_i32(&mut b, leader);
            enc_i32s(&mut b, &[1, 2]);
            enc_i32s(&mut b, &[1]);
        }
        b
    }

    /// What broker `id` answers: offsets only for the partition it leads,
    /// groups only its own.
    fn answers(id: i32, metadata: Vec<u8>) -> impl Fn(i16, i16, &[u8]) -> Vec<u8> {
        move |key, version, body| {
            let mut b = Vec::new();
            match key {
                METADATA => {
                    assert_eq!(body.last(), Some(&0), "must not create topics");
                    return metadata.clone();
                }
                LIST_OFFSETS => {
                    assert_eq!(version, 1);
                    let mut d = Dec::new(body);
                    d.i32().unwrap();
                    d.i32().unwrap();
                    let topic = d.str().unwrap();
                    let asked = d.array(|d| Ok((d.i32()?, d.i64()?))).unwrap();
                    enc_i32(&mut b, 1);
                    enc_str(&mut b, &topic);
                    enc_i32(&mut b, asked.len() as i32);
                    for (p, _) in asked {
                        enc_i32(&mut b, p);
                        i16s(&mut b, if p + 1 == id { 0 } else { 6 });
                        enc_i64(&mut b, -1);
                        enc_i64(&mut b, if p + 1 == id { 100 * id as i64 } else { -1 });
                    }
                }
                LIST_GROUPS => {
                    i16s(&mut b, 0);
                    enc_i32(&mut b, 1);
                    enc_str(&mut b, &format!("group-{id}"));
                    enc_str(&mut b, "consumer");
                }
                DESCRIBE_GROUPS => {
                    let ids = Dec::new(body).array(|d| d.str()).unwrap();
                    enc_i32(&mut b, ids.len() as i32);
                    for g in ids {
                        i16s(&mut b, if g == format!("group-{id}") { 0 } else { 16 });
                        enc_str(&mut b, &g);
                        for text in ["Stable", "consumer", "range"] {
                            enc_str(&mut b, text);
                        }
                        enc_i32(&mut b, 0);
                    }
                }
                FIND_COORDINATOR => {
                    i16s(&mut b, 0);
                    enc_i32(&mut b, 2);
                    enc_str(&mut b, "ignored.example");
                    enc_i32(&mut b, 1);
                }
                OFFSET_FETCH => {
                    enc_i32(&mut b, 1);
                    enc_str(&mut b, "orders");
                    enc_i32(&mut b, 2);
                    for (p, offset) in [(0, 40), (1, -1)] {
                        enc_i32(&mut b, p);
                        enc_i64(&mut b, offset);
                        i16s(&mut b, -1);
                        i16s(&mut b, 0);
                    }
                    i16s(&mut b, 0);
                }
                API_VERSIONS => {
                    i16s(&mut b, 0);
                    enc_i32(&mut b, 1);
                    for v in [DESCRIBE_CONFIGS, if id == 9 { 0 } else { 1 }, if id == 9 { 0 } else { 4 }] {
                        i16s(&mut b, v);
                    }
                }
                DESCRIBE_CONFIGS => {
                    assert_eq!(version, if id == 9 { 0 } else { 1 });
                    enc_i32(&mut b, 0);
                    enc_i32(&mut b, 1);
                    i16s(&mut b, 0);
                    i16s(&mut b, -1);
                    b.push(2);
                    enc_str(&mut b, "orders");
                    enc_i32(&mut b, 2);
                    for (name, value) in [("retention.ms", "60000"), ("cleanup.policy", "delete")] {
                        enc_str(&mut b, name);
                        enc_str(&mut b, value);
                        b.extend([0, 1, 0]);
                        if version == 1 {
                            enc_i32(&mut b, 1);
                            enc_str(&mut b, name);
                            enc_str(&mut b, value);
                            b.push(1);
                        }
                    }
                }
                other => panic!("unexpected api {other}"),
            }
            b
        }
    }

    /// Two brokers that know each other.
    async fn pair() -> (Fake, Fake) {
        let shared = std::sync::Arc::new(std::sync::OnceLock::<Vec<u8>>::new());
        let start = |id| {
            let shared = shared.clone();
            broker(move |key, version, body| answers(id, shared.get().unwrap().clone())(key, version, body))
        };
        let (one, two) = (start(1).await, start(2).await);
        shared.set(metadata(&[&one.addr, &two.addr])).unwrap();
        (one, two)
    }

    async fn open(addr: &str) -> Cluster {
        Cluster::open(&[addr.to_string()]).await.unwrap()
    }

    fn wanted(topic: &Topic) -> Vec<(TopicPartition, i32)> {
        topic.partitions.iter().map(|p| ((topic.name.clone(), p.id), p.leader)).collect()
    }

    #[tokio::test]
    async fn offsets_come_from_each_partitions_leader() {
        let (one, two) = pair().await;
        let mut cluster = open(&one.addr).await;
        let topic = cluster.topic("orders").await.unwrap();
        assert_eq!(topic.partitions.iter().map(|p| p.leader).collect::<Vec<_>>(), [1, 2, -1]);
        assert_eq!(topic.replication_factor(), 2);

        let offsets = cluster.offsets(&wanted(&topic), LATEST).await;
        assert_eq!(offsets[&("orders".into(), 0)], Ok(100));
        assert_eq!(offsets[&("orders".into(), 1)], Ok(200));
        assert_eq!(describe_failures(&offsets), ["No offsets for orders, partition 2: no leader available"]);
        assert_eq!(*two.asked.lock().unwrap(), [LIST_OFFSETS]);
    }

    #[tokio::test]
    async fn groups_come_from_all_brokers() {
        let (one, _two) = pair().await;
        let mut cluster = open(&one.addr).await;
        let (mut groups, mut warnings) = cluster.groups().await.unwrap();
        cluster.load_states(&mut groups, &mut warnings).await;
        let found: Vec<_> = groups.iter().map(|g| (g.id.as_str(), g.state.as_str(), g.coordinator)).collect();
        assert_eq!(found, [("group-1", "Stable", 1), ("group-2", "Stable", 2)]);
        assert!(warnings.is_empty());
    }

    #[tokio::test]
    async fn a_group_is_asked_of_its_coordinator() {
        let (one, _two) = pair().await;
        let mut cluster = open(&one.addr).await;
        let coordinator = cluster.coordinator("group-2").await.unwrap();
        assert_eq!(cluster.describe_group(coordinator, "group-2").await.unwrap().state, "Stable");
        let wrong = cluster.describe_group(1, "group-2").await.unwrap_err();
        assert!(wrong.contains("not the group's coordinator"), "{wrong}");
        // Only what was committed.
        assert_eq!(cluster.committed(coordinator, "group-2", None).await.unwrap(), [(("orders".into(), 0), 40)]);
    }

    #[tokio::test]
    async fn a_broker_that_is_down_is_named_and_the_rest_still_answers() {
        // Broker 1 is unreachable, broker 2 is the one we connect to.
        let shared = std::sync::Arc::new(std::sync::OnceLock::<Vec<u8>>::new());
        let known = shared.clone();
        let two = broker(move |k, v, b| answers(2, known.get().unwrap().clone())(k, v, b)).await;
        shared.set(metadata(&["127.0.0.1:1", &two.addr])).unwrap();
        let mut cluster = open(&two.addr).await;
        let topic = cluster.topic("orders").await.unwrap();
        let offsets = cluster.offsets(&wanted(&topic), LATEST).await;
        assert_eq!(offsets[&("orders".into(), 1)], Ok(200));
        assert!(offsets[&("orders".into(), 0)].as_ref().unwrap_err().contains("127.0.0.1:1"));
        let (groups, warnings) = cluster.groups().await.unwrap();
        assert_eq!(groups.len(), 1);
        assert_eq!(warnings.len(), 1);
        assert!(warnings[0].starts_with("Groups of broker 1 are missing"), "{warnings:?}");
    }

    #[tokio::test]
    async fn a_single_broker_is_used_whatever_address_it_advertises() {
        let one = broker(answers(1, metadata(&["kafka.internal.example:9092"]))).await;
        let mut cluster = open(&one.addr).await;
        let topic = cluster.topic("orders").await.unwrap();
        assert_eq!(cluster.offsets(&wanted(&topic), EARLIEST).await[&("orders".into(), 0)], Ok(100));
    }

    #[tokio::test]
    async fn configs_are_read_from_old_and_new_brokers() {
        for id in [1, 9] {
            let one = broker(answers(id, metadata(&["127.0.0.1:1"]))).await;
            let configs = open(&one.addr).await.topic_configs("orders").await.unwrap();
            assert_eq!(configs, [
                ("cleanup.policy".to_string(), Some("delete".to_string())),
                ("retention.ms".to_string(), Some("60000".to_string())),
            ]);
        }
    }

    #[tokio::test]
    async fn addresses_that_do_not_answer_are_skipped() {
        let one = broker(answers(1, metadata(&["127.0.0.1:1"]))).await;
        assert!(Cluster::open(&["127.0.0.1:1".into(), one.addr.clone()]).await.is_ok());
        let error = Cluster::open(&["127.0.0.1:1".into()]).await.err().unwrap();
        assert!(error.contains("127.0.0.1:1"), "{error}");
        assert!(Cluster::open(&[]).await.is_err());
    }
}
