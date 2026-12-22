<!-- after: Database và cache -->
## Hệ thống phân tán và cơ sở dữ liệu bổ sung

Các câu về giao dịch, nhân bản dữ liệu, đánh đổi trong hệ thống phân tán và bảo vệ API.

### ACID và MVCC

**Q:** What do ACID and MVCC mean?

**Trả lời:** ACID nghĩa là transaction có tính nguyên tử (làm hết hoặc không làm gì), nhất quán (ràng buộc luôn đúng), cô lập (transaction chạy song song không thấy phần dở dang của nhau) và bền vững (đã commit thì không mất khi sập). Nguyên tử và bền vững đến từ undo log và redo log. Cô lập chủ yếu nhờ MVCC: mỗi dòng giữ nhiều phiên bản, người đọc thấy một bản chụp, nên đọc không chặn ghi.

*"ACID means a transaction is atomic, all or nothing; consistent, constraints always hold; isolated, concurrent transactions don't see each other's partial work; and durable, committed data survives a crash. Atomicity and durability come from the undo and redo logs. Isolation is mostly done with MVCC: each row keeps versions and a reader sees a snapshot, so readers don't block writers."*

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

- *How does a database stay durable if power fails right after commit?* → It writes the change to the redo log, the write-ahead log, and flushes it to disk before confirming the commit. After a crash it replays the log.
  VI: DB ghi thay đổi vào redo log (write-ahead log) và đẩy xuống đĩa trước khi báo commit thành công. Sau khi sập, nó chạy lại log.
- *What does MVCC cost?* → Old row versions must be kept for active snapshots, so long transactions bloat the undo log and slow down purge. Keep transactions short.
  VI: Phải giữ các phiên bản cũ của dòng cho những snapshot còn đang dùng, nên transaction dài làm undo log phình to và làm chậm việc dọn dẹp. Hãy giữ transaction ngắn.
- *Read committed vs repeatable read under MVCC?* → Read committed takes a new snapshot for each statement; repeatable read takes one for the whole transaction.
  VI: Read committed lấy snapshot mới cho từng câu lệnh; repeatable read lấy một snapshot cho cả transaction.
- *Does a snapshot read prevent lost updates?* → No. Two transactions can read the same old value and both write. Use `SELECT ... FOR UPDATE`, an atomic `UPDATE ... SET x = x - 1`, or a version column.
  VI: Không. Hai transaction có thể cùng đọc giá trị cũ rồi cùng ghi. Hãy dùng `SELECT ... FOR UPDATE`, câu `UPDATE ... SET x = x - 1` nguyên tử, hoặc cột version.
- *What is a distributed transaction, and why avoid two-phase commit?* → An atomic commit across several resources. Two-phase commit blocks and holds locks if the coordinator fails, so microservices prefer sagas with compensation.
  VI: Là commit nguyên tử trên nhiều tài nguyên. Two-phase commit bị treo và giữ lock nếu coordinator lỗi, nên microservices thường chọn saga với bước bù trừ.

### Replication và sharding

**Q:** What's the difference between replication and sharding?

**Trả lời:** Replication sao chép dữ liệu sang node khác: primary nhận ghi, replica phục vụ đọc, nhờ đó scale được đọc và có failover. Do có độ trễ nhân bản, replica có thể chậm hơn, nên trường hợp "đọc ngay thứ mình vừa ghi" cần chú ý. Sharding chia dữ liệu ra nhiều node theo một key, scale được ghi và dung lượng, nhưng query và transaction qua nhiều shard trở nên khó, và chia lại shard rất cực.

*"Replication copies data to other nodes: a primary takes writes and replicas serve reads, which scales reads and gives failover. Because of replication lag a replica can be behind, so reading your own writes needs care. Sharding splits the data across nodes by a key, which scales writes and size, but it makes cross-shard queries and transactions hard, and resharding painful."*

| | Replication | Sharding |
| --- | --- | --- |
| Mục đích | Chịu lỗi, scale đọc | Scale ghi và dung lượng |
| Mỗi nút chứa | Toàn bộ dữ liệu | Một phần dữ liệu |
| Vấn đề chính | Độ trễ nhân bản (stale read) | Truy vấn và transaction qua nhiều shard |
| Chọn gì | Đồng bộ hay bất đồng bộ | Shard key (hash, range) |

Cần nhớ: chọn shard key là quan trọng nhất. Key phân bố đều để tránh "hot shard", và nên là thứ hay dùng để truy vấn.

**Câu đào sâu:**

- *Synchronous vs asynchronous replication?* → Synchronous waits for a replica before confirming: safer but slower, and it blocks on a failing replica. Asynchronous confirms at once, but can lose recent writes if the primary dies.
  VI: Đồng bộ chờ replica xác nhận rồi mới báo xong: an toàn hơn nhưng chậm, và bị treo khi replica lỗi. Bất đồng bộ báo xong ngay, nhưng có thể mất các lần ghi gần nhất nếu primary chết.
- *How do I handle replication lag for a user who just wrote data?* → Read from the primary for a short time after a write, route that user's reads to the primary, or check a version or timestamp before reading from a replica.
  VI: Đọc từ primary trong một khoảng ngắn sau khi ghi, chuyển các lần đọc của user đó sang primary, hoặc so version hay timestamp trước khi đọc từ replica.
- *Hash sharding vs range sharding?* → Hash spreads load evenly, but a range query must touch every shard. Range keeps neighbours together and supports range scans, but can create hot spots on recent keys.
  VI: Hash chia tải đều, nhưng query theo khoảng phải chạm mọi shard. Range giữ các key gần nhau cùng chỗ và hỗ trợ quét khoảng, nhưng dễ tạo điểm nóng ở các key mới.
- *What is consistent hashing for?* → It maps keys onto a ring, so adding or removing a node moves only a small share of keys, instead of reshuffling almost everything like `hash % n`.
  VI: Nó đặt key lên một vòng tròn, nên thêm hay bớt node chỉ dời một phần nhỏ key, thay vì xáo trộn gần hết như `hash % n`.
- *Why is a cross-shard join a problem?* → The data lives on different nodes, so the application must fetch and combine it, which is slow. Design the shard key so related rows live together, or denormalize.
  VI: Dữ liệu nằm ở nhiều node, nên ứng dụng phải tự lấy và ghép lại, rất chậm. Hãy chọn shard key để các dòng liên quan nằm cùng chỗ, hoặc phi chuẩn hóa dữ liệu.

### CAP và PACELC

**Q:** Explain the CAP theorem and PACELC.

**Trả lời:** CAP nói rằng khi mạng bị chia cắt (partition), một hệ lưu trữ phân tán phải chọn giữa nhất quán (mọi lần đọc thấy lần ghi mới nhất) và sẵn sàng (mọi request đều được trả lời). Partition là không tránh được, nên lựa chọn thực sự là CP hay AP khi có partition. PACELC bổ sung: kể cả khi không có partition, vẫn phải đánh đổi giữa độ trễ và tính nhất quán.

*"CAP says that during a network partition, a distributed store must choose between consistency, where every read sees the latest write, and availability, where every request gets an answer. Partitions can't be avoided, so the real choice is CP or AP during a partition. PACELC adds that even without a partition, there's a trade-off between latency and consistency."*

| Hệ | Khi có partition | Ví dụ điển hình |
| --- | --- | --- |
| CP | Từ chối hoặc chặn một số request để giữ nhất quán | Hệ dùng consensus (etcd, ZooKeeper), ghi vào primary duy nhất |
| AP | Vẫn trả lời, có thể dữ liệu cũ, hợp nhất sau | Cassandra, DynamoDB (chế độ mặc định) |

Cần nhớ: đây không phải "chọn 2 trong 3" cố định. Nhiều hệ cho chỉnh theo từng thao tác (ví dụ quorum đọc/ghi).

**Câu đào sâu:**

- *What does eventual consistency mean in practice?* → If no new writes arrive, all replicas converge to the same value after a while. Until then a read can return old data, so the design must tolerate it.
  VI: Nếu không có lần ghi mới, mọi replica sẽ hội tụ về cùng giá trị sau một thời gian. Trong lúc đó, đọc có thể ra dữ liệu cũ, nên thiết kế phải chấp nhận được điều này.
- *What is a quorum?* → Reading from R and writing to W of N replicas, with R + W > N, guarantees a read overlaps the latest write. Smaller values trade consistency for speed.
  VI: Đọc từ R và ghi vào W trong N replica, với R + W > N, đảm bảo lần đọc luôn chạm tới lần ghi mới nhất. Giảm R, W thì nhanh hơn nhưng kém nhất quán hơn.
- *Which would you pick for a payment balance, a social feed and a product catalogue?* → Balance: consistency (CP). Feed: availability (AP), stale is fine. Catalogue: mostly reads, so cache it and accept brief staleness.
  VI: Số dư thanh toán: ưu tiên nhất quán (CP). Feed mạng xã hội: ưu tiên sẵn sàng (AP), dữ liệu cũ một chút không sao. Danh mục sản phẩm: chủ yếu là đọc, nên cache và chấp nhận cũ trong thời gian ngắn.
- *Why can't a system be both always available and always consistent during a partition?* → The two sides can't talk to each other. Answering on both sides risks different values; refusing on one side makes it unavailable.
  VI: Hai phía không liên lạc được với nhau. Cả hai phía cùng trả lời thì có thể ra giá trị khác nhau; một phía từ chối thì phía đó không còn sẵn sàng.

### Rate limiting

**Q:** How would you implement rate limiting?

**Trả lời:** Rate limiting bảo vệ service khỏi quá nhiều request, do lạm dụng hoặc client lỗi. Thuật toán phổ biến là token bucket: token được nạp đều, mỗi request lấy một token, hết token thì trả 429. Nó cho phép bùng nổ ngắn. Khi chạy nhiều instance, em giữ bộ đếm trong Redis và cập nhật bằng script nguyên tử, và trả kèm header `Retry-After`.

*"Rate limiting protects a service from too many requests, whether from abuse or a faulty client. Token bucket is the common algorithm: tokens refill at a steady rate, each request takes one, and when the bucket is empty I return 429. It allows short bursts. Across many instances I keep the counters in Redis, updated with an atomic script, and I return a Retry-After header."*

| Thuật toán | Cách hoạt động | Đặc điểm |
| --- | --- | --- |
| Fixed window | Đếm trong mỗi khung giờ cố định | Đơn giản, nhưng dồn gấp đôi ở ranh giới khung |
| Sliding window | Đếm trong khoảng trượt gần nhất | Chính xác hơn, tốn bộ nhớ hơn |
| Token bucket | Nạp token đều, mỗi request tốn một token | Cho phép bùng nổ ngắn, phổ biến nhất |
| Leaky bucket | Xử lý ra với tốc độ cố định | Làm mượt lưu lượng, không cho bùng nổ |

Cần nhớ: giới hạn theo khóa phù hợp (user, API key, IP) và đặt ở API gateway để backend không phải tự làm.

**Câu đào sâu:**

- *What is the boundary problem of a fixed window?* → A client can send the full limit at the end of one window and again at the start of the next, so twice the limit gets through in a short time. A sliding window or token bucket avoids it.
  VI: Client có thể gửi đủ hạn mức ở cuối một khung và lại gửi đủ ở đầu khung sau, nên trong thời gian ngắn lọt qua gấp đôi giới hạn. Sliding window hoặc token bucket tránh được chuyện này.
- *How do I rate limit across many instances?* → Keep a shared counter in Redis and update it atomically, with a Lua script or `INCR` plus expiry. Local counters would multiply the limit by the number of instances.
  VI: Giữ bộ đếm chung trong Redis và cập nhật nguyên tử, bằng Lua script hoặc `INCR` kèm thời hạn. Đếm cục bộ thì giới hạn thực tế bị nhân lên theo số instance.
- *What should the response look like?* → HTTP 429 with a `Retry-After` header and clear limit headers, so well-behaved clients back off.
  VI: HTTP 429 kèm header `Retry-After` và các header cho biết hạn mức, để client tử tế biết lùi lại.
- *Rate limiting vs a circuit breaker?* → Rate limiting protects a service from its callers. A circuit breaker protects a caller from a failing service.
  VI: Rate limiting bảo vệ service khỏi bên gọi. Circuit breaker bảo vệ bên gọi khỏi một service đang lỗi.
- *What if the limiter's store, Redis, is down?* → Decide explicitly: fail open, allowing traffic and risking overload, or fail closed, rejecting and risking an outage. Many choose fail open with a local fallback limit.
  VI: Phải quyết định rõ: fail open (cho qua, chịu rủi ro quá tải) hay fail closed (từ chối, chịu rủi ro ngừng dịch vụ). Nhiều nơi chọn fail open kèm một giới hạn cục bộ dự phòng.

### CQRS và event sourcing

**Q:** What are CQRS and event sourcing, and when would you use them?

**Trả lời:** CQRS tách mô hình ghi (command làm đổi trạng thái) khỏi mô hình đọc (query), để mỗi bên được thiết kế và scale theo đúng việc của nó, ví dụ DB ghi được chuẩn hóa và kho đọc phi chuẩn hóa cập nhật qua event. Event sourcing lưu mọi thay đổi thành event không đổi, và dựng lại trạng thái bằng cách phát lại các event. Hai cách này mạnh nhưng thêm phức tạp, nên em chỉ dùng khi lợi ích rõ ràng.

*"CQRS separates the write model, commands that change state, from the read model, queries, so each can be shaped and scaled for its job. For example, a normalized write database and a denormalized read store updated by events. Event sourcing stores every change as an immutable event and rebuilds state by replaying them. Both are powerful but add complexity, so I only use them where the benefit is clear."*

| | CQRS | Event sourcing |
| --- | --- | --- |
| Ý tưởng | Tách mô hình ghi và mô hình đọc | Lưu chuỗi sự kiện thay vì trạng thái cuối |
| Lợi | Đọc nhanh, scale riêng, mô hình đơn giản mỗi bên | Lịch sử đầy đủ, audit, dựng lại trạng thái bất kỳ lúc nào |
| Giá | Dữ liệu đọc chỉ nhất quán sau cùng (eventual) | Truy vấn trạng thái phức tạp, phải quản lý phiên bản event |

Cần nhớ: hai thứ độc lập, có thể dùng CQRS mà không cần event sourcing. Phần lớn ứng dụng CRUD không cần cả hai.

**Câu đào sâu:**

- *What does the user see right after a command in CQRS?* → The read model updates asynchronously, so a query can briefly return old data. I can return the new state in the command response, or show a pending state.
  VI: Mô hình đọc được cập nhật bất đồng bộ, nên query ngay sau đó có thể ra dữ liệu cũ một lúc. Có thể trả trạng thái mới ngay trong response của command, hoặc hiển thị trạng thái "đang xử lý".
- *How do I keep the read model in sync?* → Publish events from the write side, through an outbox so none is lost, and update the read store with idempotent handlers.
  VI: Phát event từ phía ghi, qua outbox để không mất event nào, và cập nhật kho đọc bằng handler idempotent.
- *How does event sourcing deal with a long history?* → With snapshots: save the state every N events and replay only the events after the latest snapshot.
  VI: Dùng snapshot: cứ N event thì lưu trạng thái một lần, và chỉ phát lại các event sau snapshot gần nhất.
- *What is hard about changing event schemas?* → Old events stay forever, so consumers must read every historical version. Use versioned events and upcasters.
  VI: Event cũ tồn tại mãi, nên consumer phải đọc được mọi phiên bản trong quá khứ. Hãy đánh version cho event và dùng upcaster.
- *When would I not use these patterns?* → For simple CRUD, for small teams, or when reads must be strongly consistent immediately.
  VI: Với CRUD đơn giản, team nhỏ, hoặc khi dữ liệu đọc phải nhất quán ngay lập tức.

### Service discovery và load balancing

**Q:** How do service discovery and load balancing work?

**Trả lời:** Trong môi trường động, instance lên xuống liên tục nên client không dựa vào địa chỉ cố định được. Service discovery giữ một danh sách các instance khỏe: service đăng ký khi khởi động và bị gỡ khi health check thất bại. Sau đó load balancing chia request cho các instance, ở phía client hoặc qua một load balancer phía server. Trên Kubernetes, việc này do Service và DNS đảm nhận.

*"In a dynamic environment instances come and go, so clients can't rely on fixed addresses. Service discovery keeps a registry of healthy instances: services register on start and are removed when health checks fail. Load balancing then spreads requests across them, either on the client side or through a server-side balancer. In Kubernetes, Services and DNS handle this."*

| Kiểu | Ai chọn instance | Ví dụ |
| --- | --- | --- |
| Client-side | Client hỏi registry, tự chọn instance | Spring Cloud LoadBalancer + Eureka |
| Server-side | Một load balancer đứng giữa | Nginx, cloud load balancer, Kubernetes Service |

| Thuật toán | Dùng khi |
| --- | --- |
| Round robin | Instance giống nhau, request tương tự |
| Least connections | Request có thời gian xử lý khác nhau |
| Hash theo key | Cần "dính" cùng instance (cache cục bộ, session) |

Cần nhớ: health check phải phân biệt liveness (còn sống) và readiness (sẵn sàng nhận request). Nếu không, instance đang khởi động sẽ nhận traffic quá sớm.

**Câu đào sâu:**

- *What happens to in-flight requests when an instance shuts down?* → Use graceful shutdown: stop taking new requests by deregistering or failing readiness, finish the current ones, then exit. Otherwise clients see errors during every deploy.
  VI: Dùng graceful shutdown: ngừng nhận request mới bằng cách hủy đăng ký hoặc báo chưa sẵn sàng, xử lý xong request đang chạy, rồi mới thoát. Nếu không, mỗi lần deploy client sẽ gặp lỗi.
- *Why avoid sticky sessions?* → They tie a user to one instance, so load is uneven, and a failure loses the session. Prefer stateless services, with the session in a shared store or a token.
  VI: Chúng buộc user vào một instance, nên tải không đều và instance chết là mất session. Nên làm service không trạng thái, giữ session ở kho dùng chung hoặc trong token.
- *Liveness vs readiness probe?* → Liveness says the process is stuck and should be restarted. Readiness says it shouldn't get traffic right now, for example while warming up or when a dependency is down.
  VI: Liveness báo tiến trình bị treo và cần khởi động lại. Readiness báo tạm thời chưa nên nhận traffic, ví dụ đang warm-up hoặc một phụ thuộc đang lỗi.
- *Why add retries carefully behind a load balancer?* → A retry can land on another instance and repeat a non-idempotent action. Combine retries with idempotency keys and limits.
  VI: Lần thử lại có thể rơi vào instance khác và lặp lại một hành động không idempotent. Hãy kết hợp retry với idempotency key và giới hạn số lần.

### OAuth2 và OpenID Connect

**Q:** How do OAuth2 and OpenID Connect work?

**Trả lời:** OAuth2 là framework ủy quyền: người dùng cho một ứng dụng truy cập tài nguyên của mình ở service khác mà không phải đưa mật khẩu. Với authorization code flow, người dùng đăng nhập ở authorization server, server trả về một code ngắn hạn cho app, rồi app đổi code đó lấy access token. OpenID Connect xây trên OAuth2 và thêm ID token để app biết người dùng là ai.

*"OAuth2 is a framework for delegated authorization: a user lets an application access their resources on another service without sharing a password. In the authorization code flow, the user logs in at the authorization server, which returns a short-lived code to the app, and the app exchanges it for an access token. OpenID Connect builds on OAuth2 and adds an ID token that tells the app who the user is."*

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

Cần nhớ: OAuth2 trả lời "được làm gì", OIDC trả lời "người dùng là ai". Dùng authorization code kèm PKCE, không dùng implicit flow.

**Câu đào sâu:**

- *Why is there a code step instead of returning the token directly?* → The code travels through the browser, which is exposed. The token is fetched by a back-channel call from the app to the server, so it never appears in the browser URL or history.
  VI: Code đi qua trình duyệt, nơi dễ bị lộ. Token được lấy qua lời gọi trực tiếp từ app tới server, nên không bao giờ xuất hiện trên URL hay lịch sử trình duyệt.
- *What is the `state` parameter for?* → A random value the app sends and checks on the way back, to prevent cross-site request forgery on the callback.
  VI: Là giá trị ngẫu nhiên app gửi đi và kiểm tra khi được chuyển về, để chống tấn công CSRF ở bước callback.
- *What does PKCE protect against?* → A stolen authorization code. The app sends a hash, the code challenge, at the start, and the original secret, the verifier, when exchanging. A thief without the verifier can't use the code.
  VI: Chống việc code bị đánh cắp. App gửi một giá trị băm (code challenge) lúc bắt đầu và gửi bí mật gốc (verifier) khi đổi token. Kẻ trộm không có verifier thì không dùng được code.
- *How should an API validate access tokens?* → Verify the signature with the server's public keys, and check the issuer, audience, expiry and scope. For opaque tokens, call the introspection endpoint.
  VI: Kiểm tra chữ ký bằng public key của server, và kiểm tra issuer, audience, thời hạn và scope. Với token dạng opaque thì gọi endpoint introspection.
- *Where should a single-page app keep tokens?* → Prefer a backend-for-frontend that keeps tokens on the server and gives the browser an HTTP-only session cookie. Tokens in local storage can be read by any injected script.
  VI: Nên dùng backend-for-frontend giữ token ở phía server và chỉ đưa cho trình duyệt một cookie session HTTP-only. Token để trong local storage thì bất kỳ script bị chèn vào nào cũng đọc được.
