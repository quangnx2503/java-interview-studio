<!-- after: Database và cache -->
## Hệ thống phân tán và cơ sở dữ liệu bổ sung

Các câu về giao dịch, nhân bản dữ liệu, đánh đổi trong hệ thống phân tán và bảo vệ API.

### ACID và MVCC

*"ACID means a transaction is atomic (all or nothing), consistent (constraints hold), isolated (concurrent transactions do not see each other's partial work) and durable (committed data survives a crash). Atomicity and durability come from the undo and redo logs. Isolation is mostly done with MVCC: each row keeps versions, and a reader sees a snapshot, so readers do not block writers."*

| Chữ | Nghĩa | Cơ chế (InnoDB) |
| --- | --- | --- |
| A, Atomicity | Làm hết hoặc không làm gì | Undo log để rollback |
| C, Consistency | Dữ liệu luôn thoả ràng buộc | Constraint, foreign key, logic ứng dụng |
| I, Isolation | Giao dịch song song không thấy dữ liệu dở dang | MVCC và lock theo isolation level |
| D, Durability | Đã commit thì không mất | Redo log (WAL), ghi xuống đĩa khi commit |

```sql
-- Transaction A (REPEATABLE READ)           -- Transaction B
START TRANSACTION;
SELECT balance FROM account WHERE id = 1;    -- 100  (snapshot)
                                             UPDATE account SET balance = 50 WHERE id = 1; COMMIT;
SELECT balance FROM account WHERE id = 1;    -- vẫn 100: A đọc snapshot cũ
```

Cần nhớ: "consistency" trong ACID khác "consistency" trong CAP. Ở ACID là ràng buộc dữ liệu, ở CAP là mọi nút thấy cùng một giá trị.

**Câu đào sâu:**

- *How does a database stay durable if power fails right after commit?* → It writes the change to the redo log (write-ahead log) and flushes it to disk before confirming the commit. After a crash it replays the log.
- *What does MVCC cost?* → Old row versions must be kept for active snapshots, so long transactions bloat the undo log and slow purge. Keep transactions short.
- *Read committed vs repeatable read in MVCC?* → Read committed takes a new snapshot for each statement, repeatable read takes one for the whole transaction.
- *Does a snapshot read stop lost updates?* → No. Two transactions can read the same old value and both write. Use `SELECT ... FOR UPDATE`, an atomic `UPDATE ... SET x = x - 1`, or a version column.
- *What is a distributed transaction and why avoid two-phase commit?* → Atomic commit across several resources. Two-phase commit blocks if the coordinator fails and holds locks, so microservices prefer sagas with compensation.

### Replication và sharding

*"Replication copies data to other nodes: a primary takes writes and replicas serve reads, which scales reads and gives failover. Replication lag means a replica can be behind, so read-your-own-writes needs care. Sharding splits the data across nodes by a key, which scales writes and size, but makes cross-shard queries and transactions hard and resharding painful."*

| | Replication | Sharding |
| --- | --- | --- |
| Mục đích | Chịu lỗi, scale đọc | Scale ghi và dung lượng |
| Mỗi nút chứa | Toàn bộ dữ liệu | Một phần dữ liệu |
| Vấn đề chính | Độ trễ nhân bản (stale read) | Truy vấn và transaction qua nhiều shard |
| Chọn gì | Đồng bộ hay bất đồng bộ | Shard key (hash, range) |

Cần nhớ: chọn shard key tốt quan trọng nhất. Key phân bố đều tránh "hot shard", và nên là thứ truy vấn hay dùng.

**Câu đào sâu:**

- *Synchronous vs asynchronous replication?* → Synchronous waits for a replica before confirming, which is safer but slower and blocks on a failing replica. Asynchronous confirms at once and can lose recent writes if the primary dies.
- *How do I handle replication lag for a user who just wrote data?* → Read from the primary for a short time after a write, or route that user's reads to the primary, or compare a version or timestamp before reading from a replica.
- *Hash sharding vs range sharding?* → Hash spreads load evenly but makes range queries touch all shards. Range keeps neighbors together and supports range scans but can create hot spots on recent keys.
- *What is consistent hashing for?* → It maps keys onto a ring so adding or removing a node moves only a small part of the keys, instead of reshuffling almost everything like `hash % n`.
- *Why is a cross-shard join a problem?* → The data is on different nodes, so the application must fetch and combine it, which is slow. Design the shard key so related rows live together, or denormalize.

### CAP và PACELC

*"CAP says that when a network partition happens, a distributed store must choose between consistency (every read sees the latest write) and availability (every request gets an answer). Partitions are unavoidable, so the real choice is CP or AP during a partition. PACELC adds that even without a partition there is a trade-off between latency and consistency."*

| Hệ | Khi có partition | Ví dụ điển hình |
| --- | --- | --- |
| CP | Từ chối hoặc chặn một số request để giữ nhất quán | Hệ dùng consensus (etcd, ZooKeeper), ghi vào primary duy nhất |
| AP | Vẫn trả lời, có thể dữ liệu cũ, hợp nhất sau | Cassandra, DynamoDB (chế độ mặc định) |

Cần nhớ: đây không phải chọn 2 trong 3 cố định. Nhiều hệ cho chỉnh theo từng thao tác (ví dụ quorum đọc/ghi).

**Câu đào sâu:**

- *What does eventual consistency mean in practice?* → If no new writes happen, all replicas converge to the same value after some time. Meanwhile a read can return old data, so the design must tolerate it.
- *What is a quorum?* → Reading from R and writing to W of N replicas with R + W > N guarantees that a read overlaps the latest write. Smaller values trade consistency for speed.
- *Which would you pick for a payment balance, a social feed, a product catalog?* → Balance: consistency (CP). Feed: availability (AP, stale is fine). Catalog: mostly reads, cache and accept short staleness.
- *Why can't a system be both always available and always consistent under partition?* → The two sides cannot talk. Answering on both sides risks different values, and refusing on one side makes it unavailable.

### Rate limiting

*"Rate limiting protects a service from too many requests, from abuse or a faulty client. Token bucket is the common algorithm: tokens refill at a steady rate, each request takes one, and an empty bucket returns 429. It allows short bursts. In a cluster I keep the counters in Redis with an atomic script, and I return a Retry-After header."*

| Thuật toán | Cách hoạt động | Đặc điểm |
| --- | --- | --- |
| Fixed window | Đếm trong mỗi khung giờ cố định | Đơn giản, nhưng dồn gấp đôi ở ranh giới khung |
| Sliding window | Đếm trong khoảng trượt gần nhất | Chính xác hơn, tốn bộ nhớ hơn |
| Token bucket | Nạp token đều, mỗi request tốn một token | Cho phép bùng nổ ngắn, phổ biến nhất |
| Leaky bucket | Xử lý ra với tốc độ cố định | Làm mượt lưu lượng, không cho bùng nổ |

Cần nhớ: giới hạn theo khoá phù hợp (user, API key, IP) và đặt ở API gateway để backend không phải tự làm.

**Câu đào sâu:**

- *What is the boundary problem of a fixed window?* → A client can send the full limit at the end of one window and again at the start of the next, so twice the limit passes within a short time. A sliding window or token bucket avoids it.
- *How do I rate limit across many instances?* → Keep a shared counter in Redis and update it atomically (a Lua script or `INCR` with expiry), because local counters would multiply the limit by the number of instances.
- *What should the response look like?* → HTTP 429 with a `Retry-After` header, and clear limit headers, so well-behaved clients back off.
- *Rate limiting vs a circuit breaker?* → Rate limiting protects a service from callers. A circuit breaker protects a caller from a failing service.
- *What if the limiter store (Redis) is down?* → Decide explicitly: fail open (allow traffic, risk overload) or fail closed (reject, risk outage). Many choose fail open with a local fallback limit.

### CQRS và event sourcing

*"CQRS separates the write model (commands that change state) from the read model (queries), so each can be shaped and scaled for its job, for example a normalized write database and a denormalized read store updated by events. Event sourcing stores every change as an immutable event and rebuilds state by replaying them. They are powerful but add complexity, so I use them only where the benefit is clear."*

| | CQRS | Event sourcing |
| --- | --- | --- |
| Ý tưởng | Tách mô hình ghi và mô hình đọc | Lưu chuỗi sự kiện thay vì trạng thái cuối |
| Lợi | Đọc nhanh, scale riêng, mô hình đơn giản mỗi bên | Lịch sử đầy đủ, audit, dựng lại trạng thái bất kỳ lúc nào |
| Giá | Dữ liệu đọc chỉ nhất quán sau cùng (eventual) | Truy vấn trạng thái phức tạp, phải quản lý phiên bản event |

Cần nhớ: hai thứ độc lập, có thể dùng CQRS mà không event sourcing. Với phần lớn ứng dụng CRUD thì không cần.

**Câu đào sâu:**

- *What does the user see right after a command in CQRS?* → The read model is updated asynchronously, so a query can briefly return old data. I can return the new state in the command response or show a pending state.
- *How do I keep the read model in sync?* → Publish events from the write side (using an outbox so none is lost) and update the read store with idempotent handlers.
- *How does event sourcing deal with a long history?* → With snapshots: store the state every N events and replay only the events after the snapshot.
- *What is hard about changing event schemas?* → Old events stay forever, so consumers must read every historical version. Use versioned events and upcasters.
- *When would I not use these patterns?* → For simple CRUD, small teams or when strong immediate consistency on reads is required.

### Service discovery và load balancing

*"In a dynamic environment instances come and go, so clients cannot rely on fixed addresses. Service discovery keeps a registry of healthy instances: services register on start and are removed when health checks fail. Load balancing then spreads requests across them, either on the client side or through a server-side balancer. In Kubernetes this is handled by Services and DNS."*

| Kiểu | Ai chọn instance | Ví dụ |
| --- | --- | --- |
| Client-side | Client hỏi registry, tự chọn instance | Spring Cloud LoadBalancer + Eureka |
| Server-side | Một load balancer đứng giữa | Nginx, cloud load balancer, Kubernetes Service |

| Thuật toán | Dùng khi |
| --- | --- |
| Round robin | Instance giống nhau, request tương tự |
| Least connections | Request có thời gian xử lý khác nhau |
| Hash theo key | Cần "dính" cùng instance (cache cục bộ, session) |

Cần nhớ: health check phải phân biệt liveness (còn sống) và readiness (sẵn sàng nhận request), nếu không instance đang khởi động sẽ nhận traffic quá sớm.

**Câu đào sâu:**

- *What happens to in-flight requests when an instance is shut down?* → Use graceful shutdown: stop receiving new requests (deregister or fail readiness), finish current ones, then exit. Otherwise clients see errors during deploys.
- *Why avoid sticky sessions?* → They tie a user to one instance, so load is uneven and a failure loses the session. Prefer stateless services with the session in a shared store or a token.
- *Liveness vs readiness probe?* → Liveness says the process is stuck and should be restarted. Readiness says it should not get traffic yet or now, for example while warming up or when a dependency is down.
- *Why add retries only with care behind a load balancer?* → A retry may hit another instance and repeat a non-idempotent action. Combine retries with idempotency keys and limits.

### OAuth2 và OpenID Connect

*"OAuth2 is a framework for delegated authorization: a user lets an application access their resources on another service without sharing a password. In the authorization code flow the user logs in at the authorization server, which returns a short-lived code to the app, and the app exchanges it for an access token. OpenID Connect builds on OAuth2 and adds an ID token that tells the app who the user is."*

```
1. App chuyển người dùng tới Authorization Server (client_id, scope, redirect_uri, state, code_challenge)
2. Người dùng đăng nhập và đồng ý
3. Authorization Server chuyển về redirect_uri kèm  ?code=...
4. App (phía server) đổi code lấy access token (+ refresh token, ID token)
5. App gọi Resource Server với  Authorization: Bearer <access token>
```

| Khái niệm | Vai trò |
| --- | --- |
| Access token | Cho phép gọi API, ngắn hạn |
| Refresh token | Lấy access token mới, dài hạn, giữ kín |
| ID token (OIDC) | Cho app biết người dùng là ai (JWT) |
| Scope | Phạm vi quyền được cấp |
| PKCE | Bảo vệ luồng code cho app công khai (SPA, mobile) |

Cần nhớ: OAuth2 trả lời "được làm gì", OIDC trả lời "người dùng là ai". Dùng authorization code với PKCE, không dùng implicit flow.

**Câu đào sâu:**

- *Why is there a code step instead of returning the token directly?* → The code goes through the browser, which is exposed. The token is obtained by a back-channel call from the app to the server, so it never sits in the browser URL or history.
- *What is the `state` parameter for?* → A random value that the app sends and checks on return, to prevent cross-site request forgery on the callback.
- *What does PKCE protect against?* → A stolen authorization code. The app sends a hash (code challenge) at the start and the original secret (verifier) when exchanging, so a thief without the verifier cannot use the code.
- *How should access tokens be validated by an API?* → Verify the signature with the server's public keys, check issuer, audience, expiry and scope. For opaque tokens call the introspection endpoint.
- *Where should a single-page app keep tokens?* → Prefer a backend-for-frontend that keeps tokens server-side and gives the browser an HTTP-only session cookie. Tokens in local storage can be read by any injected script.
