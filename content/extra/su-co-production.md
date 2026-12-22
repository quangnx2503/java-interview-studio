<!-- after: API, microservices và vận hành -->
## Xử lý sự cố production

Các câu "nếu production gặp X thì bạn làm gì?". Người phỏng vấn muốn nghe một quy trình bình tĩnh, có thứ tự, chứ không phải một câu đoán. Mọi câu trong chương dùng chung một khung:

1. **Khoanh vùng:** ai bị ảnh hưởng, endpoint nào, từ lúc nào, nặng cỡ nào.
2. **Đối chiếu thời gian:** có deploy, đổi cấu hình, đổi dữ liệu hay traffic tăng đúng lúc đó không.
3. **Giảm ảnh hưởng trước:** rollback, tắt feature flag, scale thêm, chặn traffic xấu. Sửa tận gốc để sau.
4. **Tách độ trễ:** thời gian nằm ở code, ở chờ connection pool, ở database hay ở service bên ngoài.
5. **Tìm nguyên nhân gốc:** metric → trace → log → thread dump, heap dump, `EXPLAIN`.
6. **Phòng ngừa:** test tái hiện, cảnh báo sớm hơn, giới hạn (timeout, pool, rate limit), postmortem.

Nguồn tham khảo (đọc để mở rộng, nội dung chương được viết lại theo cách riêng):

- [Spring Boot Actuator: metrics, health, observability](https://docs.spring.io/spring-boot/reference/actuator/index.html)
- [HikariCP: About Pool Sizing](https://github.com/brettwooldridge/HikariCP/wiki/About-Pool-Sizing)
- [MySQL: The Slow Query Log](https://dev.mysql.com/doc/refman/8.0/en/slow-query-log.html)
- [Java Troubleshooting Guide (Oracle)](https://docs.oracle.com/en/java/javase/21/troubleshoot/)
- [Amazon SQS dead-letter queues](https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-dead-letter-queues.html)
- [Google SRE Book: Postmortem Culture](https://sre.google/sre-book/postmortem-culture/)

### API trả lỗi 500 ngay sau khi deploy

**Q:** An API starts returning 500 errors right after a deploy. What do you do?

**Trả lời:** Việc đầu tiên là xác nhận mức ảnh hưởng: tỷ lệ lỗi bao nhiêu, endpoint nào, mọi instance hay chỉ instance mới. Nếu thời điểm lỗi khớp với lần deploy thì rollback ngay, không ngồi debug trên production khi khách đang bị lỗi. Khi hệ thống đã ổn, tôi lấy một request lỗi, theo trace id tìm stack trace trong log, rồi so sánh diff của bản deploy: code, cấu hình, migration database, phiên bản thư viện. Cuối cùng là sửa, thêm test tái hiện, và xem vì sao test hay canary không bắt được.

*"First I confirm the impact: the error rate, which endpoints, and whether it's every instance or only the new ones. If the errors line up with the deploy, I roll back right away instead of debugging in production while customers are failing. Once things are stable, I take one failing request, follow its trace id to the stack trace in the logs, and compare the deploy's diff: code, configuration, database migrations and library versions. Then I fix it, add a test that reproduces it, and ask why tests or the canary didn't catch it."*

**Cách điều tra:**

- Dashboard: error rate và số request theo phiên bản (`http.server.requests` tag `status`, `uri`), đánh dấu thời điểm deploy.
- Log: lọc theo `traceId` của một request lỗi, đọc exception đầu tiên (nguyên nhân gốc thường nằm ở `Caused by` cuối cùng).
- So sánh: `git diff` giữa hai tag, file cấu hình theo môi trường, script migration, `mvn dependency:tree`.
- Hay gặp: thiếu biến môi trường hay secret ở môi trường mới, migration chưa chạy hoặc chạy sai thứ tự, thay đổi API làm client cũ gửi sai định dạng, `NullPointerException` với dữ liệu cũ.

Cần nhớ: rollback trước, điều tra sau. Một câu trả lời tốt luôn có bước "vì sao quy trình không bắt được lỗi này".

**Câu đào sâu:**

- *What if you can't roll back because the deploy included a database migration?* → That's why migrations should be backward compatible: expand first (add the new column), deploy code that handles both, then contract later. If it's already broken, roll forward with a small fix or a feature flag that turns the new path off.
  VI: Đó là lý do migration phải tương thích ngược: mở rộng trước (thêm cột mới), deploy code chạy được với cả hai, rồi mới thu gọn sau. Nếu đã hỏng thì sửa tiến bằng một bản vá nhỏ, hoặc dùng feature flag để tắt luồng mới.
- *Only some instances return 500. What does that tell you?* → It points to something per instance: a bad node, a half-finished rollout, different configuration, or a local cache. Compare a good and a bad instance, and take the bad one out of the load balancer first.
  VI: Điều đó chỉ ra vấn đề riêng từng instance: một node hỏng, rollout chưa xong, cấu hình khác nhau, hoặc cache cục bộ. So sánh instance tốt và xấu, và trước tiên rút instance xấu khỏi load balancer.
- *How would you catch this before it reaches all users?* → Canary or blue-green deploys, with automatic rollback when the error rate or p99 crosses a threshold, plus smoke tests right after deploy.
  VI: Deploy canary hoặc blue-green, tự động rollback khi tỷ lệ lỗi hoặc p99 vượt ngưỡng, cộng với smoke test ngay sau khi deploy.

### API ngày càng chậm dần

**Q:** An API gets slower and slower over days until you restart it. How do you investigate?

**Trả lời:** Chậm dần rồi khỏi khi restart là dấu hiệu tài nguyên bị tích luỹ: bộ nhớ rò rỉ khiến GC chạy liên tục, connection hay thread bị giữ mà không trả, cache không có giới hạn, hoặc bảng dữ liệu lớn dần mà query không có index. Tôi xem biểu đồ theo ngày: heap sau mỗi lần GC có tăng dần không, thời gian GC, số thread, số connection đang dùng, và độ trễ của từng query. Nếu heap tăng thì lấy heap dump để xem object nào chiếm nhiều nhất. Nếu chỉ một query chậm dần theo lượng dữ liệu thì xem `EXPLAIN`.

*"Getting slower until a restart fixes it points to something accumulating: a memory leak that makes GC run constantly, connections or threads that are never released, an unbounded cache, or a growing table queried without an index. I look at the trend over days: heap after each GC, GC time, thread count, active connections, and per-query latency. If the heap keeps rising, I take a heap dump and see which objects dominate. If one query slows down as data grows, I check its EXPLAIN plan."*

**Cách điều tra:**

- Metric JVM: `jvm.memory.used` sau GC, `jvm.gc.pause`, `jvm.threads.live`; Hikari `hikaricp.connections.active`, `pending`.
- Heap: `jcmd <pid> GC.heap_info`, `jcmd <pid> GC.heap_dump /tmp/app.hprof`, mở bằng Eclipse MAT xem "dominator tree".
- Thread: `jcmd <pid> Thread.print` vài lần cách nhau vài giây, tìm thread kẹt hoặc số thread tăng mãi.
- Database: slow query log, `EXPLAIN`, kích thước bảng theo thời gian.

Cần nhớ: "khỏi khi restart" gần như luôn là trạng thái bị tích luỹ trong process. Restart chỉ là giảm ảnh hưởng tạm thời, không phải cách sửa.

**Câu đào sâu:**

- *Which Java code patterns cause memory leaks most often?* → Static maps used as caches with no eviction, listeners that are registered but never removed, ThreadLocal values not cleared in thread pools, and unclosed streams or result sets.
  VI: Map static làm cache mà không có cơ chế loại bỏ, listener đăng ký mà không bao giờ gỡ, giá trị ThreadLocal không được xoá trong thread pool, và stream hay result set không được đóng.
- *How do you make a cache safe?* → Give it a maximum size and an expiry, for example Caffeine with `maximumSize` and `expireAfterWrite`, and monitor its hit rate and size.
  VI: Đặt kích thước tối đa và thời hạn, ví dụ Caffeine với `maximumSize` và `expireAfterWrite`, và theo dõi tỷ lệ hit và kích thước của nó.
- *Is scheduling a nightly restart acceptable?* → Only as a temporary measure while you find the leak. It hides the problem and fails as soon as traffic grows faster.
  VI: Chỉ chấp nhận tạm thời trong lúc tìm chỗ rò rỉ. Nó che giấu vấn đề và sẽ thất bại ngay khi traffic tăng nhanh hơn.

### Độ trễ cao nhưng CPU vẫn thấp

**Q:** Latency is high but CPU is low. Where do you look?

**Trả lời:** CPU thấp mà vẫn chậm nghĩa là request đang chờ chứ không phải đang tính toán. Có bốn chỗ hay chờ: chờ lấy connection từ pool, chờ database (lock hoặc query chậm), chờ service bên ngoài, hoặc chờ lock trong code. Tôi tách thời gian của một request chậm bằng trace để thấy span nào chiếm nhiều nhất. Metric `hikaricp.connections.pending` và `connection acquire time` cho biết có đang xếp hàng chờ connection không. Thread dump cho thấy phần lớn thread đang `WAITING` hay `BLOCKED` ở đâu.

*"Low CPU with high latency means requests are waiting, not computing. There are four usual places: waiting for a connection from the pool, waiting on the database for locks or slow queries, waiting on an external service, or waiting on a lock in our own code. I break down one slow request with a trace to see which span takes the time. Hikari's pending count and acquire time tell me whether requests queue for connections. A thread dump shows where most threads are WAITING or BLOCKED."*

**Cách điều tra:**

- Trace (Micrometer Tracing, OpenTelemetry): span nào dài nhất: `SELECT`, `HTTP GET payment`, hay khoảng trống trước span DB (chờ pool).
- Pool: `hikaricp.connections.pending > 0`, `hikaricp.connections.acquire` cao, log `Connection is not available, request timed out`.
- Thread dump: nhiều thread ở `HikariPool.getConnection`, `SocketInputStream.read` (chờ mạng) hay `BLOCKED on <monitor>`.
- Database: `SHOW PROCESSLIST`, `performance_schema.data_lock_waits` để thấy lock đang chờ.

Cần nhớ: luôn tách độ trễ trước khi sửa. "Tăng thêm instance" không giúp gì nếu tất cả đang chờ cùng một database.

**Câu đào sâu:**

- *A thread dump shows 200 threads in SocketInputStream.read on the same host. What now?* → A downstream service is slow and we have no or too long a timeout. Set connect and read timeouts, add a circuit breaker, and limit concurrent calls with a bulkhead so it can't take every thread.
  VI: Service phía sau đang chậm và mình không có timeout hoặc timeout quá dài. Đặt connect timeout và read timeout, thêm circuit breaker, và giới hạn số lời gọi đồng thời bằng bulkhead để nó không chiếm hết thread.
- *Why can a bigger thread pool make it worse?* → More threads just send more concurrent work to the same bottleneck, the database or the downstream service, which slows everyone down further.
  VI: Thêm thread chỉ đẩy thêm việc đồng thời vào cùng một điểm nghẽn, database hay service phía sau, khiến mọi thứ càng chậm hơn.
- *What are p50, p95 and p99, and why not use the average?* → They're percentiles: 99% of requests are faster than p99. The average hides the slow tail that real users feel.
  VI: Đó là phân vị: 99% request nhanh hơn p99. Trung bình che mất phần đuôi chậm mà người dùng thật cảm nhận.

### CPU lên 100%

**Q:** One service suddenly runs at 100% CPU. How do you find the cause?

**Trả lời:** Trước hết xem CPU đó là của code ứng dụng hay của GC. Nếu thời gian GC cao và heap gần đầy thì đó thật ra là vấn đề bộ nhớ. Nếu không, tôi tìm thread nào đang tiêu CPU: `top -H` để lấy thread id nóng nhất, đổi sang hex rồi tìm trong thread dump, hoặc dùng profiler như async-profiler để xem flame graph. Nguyên nhân hay gặp là vòng lặp vô tận, regex bị backtracking với đầu vào xấu, serialize hay xử lý một danh sách cực lớn, hoặc traffic tăng thật. Trong lúc đó tôi scale thêm hoặc chặn nguồn traffic bất thường để giảm ảnh hưởng.

*"First I check whether the CPU is application code or GC. If GC time is high and the heap is nearly full, it's really a memory problem. Otherwise I find which thread burns CPU: top -H gives the hottest thread id, which I convert to hex and look up in a thread dump, or I use a profiler like async-profiler for a flame graph. Common causes are an infinite loop, a regex backtracking on bad input, serialising or processing a huge list, or real traffic growth. Meanwhile I scale out or block abnormal traffic to limit the impact."*

**Cách điều tra:**

- GC hay code: `jvm.gc.pause`, `jstat -gcutil <pid> 1000`. GC chiếm phần lớn thời gian → xem phần bộ nhớ.
- Thread nóng: `top -H -p <pid>` → thread id → `printf '%x' <tid>` → tìm `nid=0x...` trong `jcmd <pid> Thread.print`.
- Profiler: async-profiler hoặc Java Flight Recorder (`jcmd <pid> JFR.start duration=60s filename=cpu.jfr`).
- Traffic: số request theo client hay IP; một client gửi gấp trăm lần bình thường → rate limit.

Cần nhớ: thread dump nhiều lần liên tiếp mạnh hơn một lần. Thread nào luôn ở cùng một chỗ và đang `RUNNABLE` là nghi phạm chính.

**Câu đào sâu:**

- *How can a regular expression take 100% CPU?* → Nested quantifiers like `(a+)+` can backtrack exponentially on input that almost matches. Avoid nested quantifiers, limit input length, or use possessive quantifiers.
  VI: Các lượng từ lồng nhau như `(a+)+` có thể backtrack theo cấp số mũ với đầu vào gần khớp. Tránh lượng từ lồng nhau, giới hạn độ dài đầu vào, hoặc dùng possessive quantifier.
- *Is it safe to run a profiler in production?* → Sampling profilers such as async-profiler and JFR have low overhead, around one or two percent, and are designed for production. Instrumenting profilers are not.
  VI: Profiler kiểu lấy mẫu như async-profiler và JFR tốn rất ít, khoảng một hai phần trăm, và được thiết kế cho production. Profiler kiểu chèn mã thì không.
- *CPU is high only after a traffic spike. Fix the code or scale?* → Scale first to stop the impact, then profile under load. If cost per request is reasonable, set up autoscaling; if one endpoint is unusually expensive, optimise it or cache it.
  VI: Scale trước để chặn ảnh hưởng, rồi profile khi có tải. Nếu chi phí mỗi request hợp lý thì cấu hình autoscaling; nếu một endpoint tốn bất thường thì tối ưu hoặc cache nó.

### OutOfMemoryError và rò rỉ bộ nhớ

**Q:** A service crashes with OutOfMemoryError. How do you investigate?

**Trả lời:** Tôi đọc kỹ thông báo vì mỗi loại OOM có nguyên nhân khác: `Java heap space` là heap đầy, `Metaspace` là quá nhiều class (thường do classloader rò rỉ), `unable to create native thread` là quá nhiều thread, còn container bị kill mà không có OOM trong log thường là bộ nhớ ngoài heap vượt giới hạn container. Với heap, tôi bật sẵn `-XX:+HeapDumpOnOutOfMemoryError` để có file dump đúng lúc sập, rồi mở bằng Eclipse MAT xem object nào giữ nhiều bộ nhớ nhất và ai đang tham chiếu tới nó. Hay gặp nhất là cache không giới hạn, đọc cả bảng lớn vào một list, hoặc một collection static cứ thêm mãi.

*"I read the message carefully because each OOM type has a different cause: Java heap space means the heap is full; Metaspace means too many classes, often a classloader leak; unable to create native thread means too many threads; and a container killed with no OOM in the log usually means off-heap memory exceeded the container limit. For the heap, I keep -XX:+HeapDumpOnOutOfMemoryError on so I get a dump at the moment of the crash, then open it in Eclipse MAT to see which objects retain the most memory and what references them. The usual culprits are an unbounded cache, loading a whole large table into a list, or a static collection that only grows."*

**Cách điều tra:**

- Cấu hình sẵn: `-XX:+HeapDumpOnOutOfMemoryError -XX:HeapDumpPath=/dumps`, `-XX:MaxRAMPercentage=75` trong container.
- Phân tích: Eclipse MAT → Leak Suspects, Dominator Tree, "Path to GC roots".
- So sánh hai heap histogram cách nhau một giờ: `jcmd <pid> GC.class_histogram`; class nào tăng mãi là manh mối.
- Container: `kubectl describe pod` hoặc sự kiện của nền tảng có `OOMKilled`, so với `-Xmx` + metaspace + thread stack.

Cần nhớ: tăng `-Xmx` chỉ đúng khi heap dùng ổn định nhưng thiếu. Nếu heap sau GC cứ tăng mãi thì đó là rò rỉ, thêm bộ nhớ chỉ làm chậm thời điểm sập.

**Câu đào sâu:**

- *How do you export one million rows without running out of memory?* → Stream them instead of loading a list: page with keyset pagination or use a streaming query with a fetch size, and write each batch to the output as you go.
  VI: Đọc theo luồng thay vì nạp cả list: phân trang bằng keyset hoặc dùng query dạng stream có fetch size, và ghi từng lô ra kết quả ngay khi đọc.
- *What's the difference between shallow and retained size in MAT?* → Shallow size is the object itself; retained size is everything that would be freed if it were collected. Look at retained size to find the real holder.
  VI: Shallow size là kích thước của chính object; retained size là toàn bộ bộ nhớ sẽ được giải phóng nếu object đó bị thu hồi. Hãy xem retained size để tìm ra thứ thật sự đang giữ bộ nhớ.
- *Why might a container be killed even though the heap is fine?* → The JVM also uses metaspace, thread stacks, direct buffers and code cache. If -Xmx is set close to the container limit, the total goes over it. Leave headroom or use MaxRAMPercentage.
  VI: JVM còn dùng metaspace, stack của thread, direct buffer và code cache. Nếu đặt -Xmx sát giới hạn container thì tổng sẽ vượt. Hãy chừa khoảng trống hoặc dùng MaxRAMPercentage.

### Hết connection trong pool database

**Q:** Logs show "Connection is not available, request timed out". What's happening and how do you fix it?

**Trả lời:** Mọi connection trong pool đang bị giữ và request mới phải chờ cho tới khi hết `connectionTimeout`. Nguyên nhân thường không phải pool quá nhỏ mà là connection bị giữ quá lâu: transaction bọc cả lời gọi HTTP chậm ra ngoài, query chậm, connection bị rò rỉ do không đóng, hoặc một service bên ngoài treo khiến thread giữ connection mà chờ. Tôi xem `active`, `idle`, `pending` của Hikari, bật `leakDetectionThreshold` để log stack trace của chỗ giữ connection quá lâu, và đọc thread dump xem thread đang giữ connection làm gì. Cách sửa là rút ngắn thời gian giữ connection; chỉ tăng pool khi database còn sức.

*"Every connection in the pool is in use and new requests wait until connectionTimeout. The cause is rarely that the pool is too small; it's that connections are held too long: a transaction wrapping a slow HTTP call, a slow query, a leaked connection that's never closed, or a hung downstream service while the thread holds a connection. I check Hikari's active, idle and pending counts, turn on leakDetectionThreshold to log the stack trace of whoever holds a connection too long, and read a thread dump to see what those threads are doing. The fix is to hold connections for less time; I only grow the pool if the database has capacity to spare."*

**Cách điều tra:**

- Metric: `hikaricp.connections.active` = max, `pending` > 0, `hikaricp.connections.usage` (thời gian giữ) tăng.
- `spring.datasource.hikari.leak-detection-threshold=20000` → log "Apparent connection leak detected" kèm stack trace.
- Thread dump: thread đang giữ connection đang ở đâu (gọi HTTP, chờ lock, đọc kết quả lớn).
- Database: `SHOW PROCESSLIST` có nhiều connection ở trạng thái `Sleep` trong transaction mở → transaction bị bỏ dở.

Cần nhớ: không gọi service bên ngoài bên trong `@Transactional`. Pool lớn hơn không sửa được connection bị giữ lâu, và có thể làm database quá tải.

**Câu đào sâu:**

- *How big should the pool be?* → Small. A common starting point is around cores times two plus effective disks on the database side, and the total across all instances must stay below the database's max connections. Measure, don't guess.
  VI: Nhỏ thôi. Điểm bắt đầu phổ biến là khoảng số core nhân hai cộng số đĩa phía database, và tổng của mọi instance phải thấp hơn max connections của database. Đo đạc, đừng đoán.
- *Does Open Session in View matter here?* → Yes. With spring.jpa.open-in-view on, the connection can be held through view rendering and JSON serialisation. Turn it off and fetch what you need in the service.
  VI: Có. Khi bật spring.jpa.open-in-view, connection có thể bị giữ suốt lúc render view và serialize JSON. Hãy tắt nó và lấy đủ dữ liệu cần thiết trong service.
- *How do you protect the pool from a slow downstream?* → Keep the remote call outside the transaction, set a timeout on it, and use a circuit breaker so failures return fast instead of piling up.
  VI: Đặt lời gọi từ xa ngoài transaction, đặt timeout cho nó, và dùng circuit breaker để lỗi trả về nhanh thay vì dồn ứ.

### Query chậm và database lên 100% CPU

**Q:** The database CPU is at 100% and every API is slow. What do you do?

**Trả lời:** Đầu tiên tìm query nào đang ăn tài nguyên: `SHOW PROCESSLIST` cho thấy query đang chạy và đã chạy bao lâu, slow query log và `performance_schema` cho thấy query nào tốn nhiều nhất tính tổng. Thường là một query mới không có index phải quét cả bảng, một query N+1 bắn hàng nghìn lần, hoặc thống kê của bảng lỗi thời khiến optimizer chọn sai kế hoạch. Để giảm ảnh hưởng, tôi kill query đang chạy quá lâu, tắt tính năng gây ra nó, hoặc chuyển truy vấn báo cáo sang replica. Sau đó `EXPLAIN` query, thêm index phù hợp, và kiểm tra lại.

*"First I find which queries are consuming the database: SHOW PROCESSLIST shows what's running and for how long, and the slow query log and performance_schema show which queries cost the most in total. It's usually a new query without an index doing a full scan, an N+1 pattern firing thousands of times, or stale table statistics leading the optimizer to a bad plan. To limit the impact I kill runaway queries, disable the feature behind them, or move reporting queries to a replica. Then I run EXPLAIN, add the right index, and verify."*

**Cách điều tra:**

- Đang chạy: `SHOW FULL PROCESSLIST`; quá lâu → `KILL <id>`.
- Tổng chi phí: `performance_schema.events_statements_summary_by_digest` sắp theo `SUM_TIMER_WAIT`.
- Kế hoạch: `EXPLAIN` / `EXPLAIN ANALYZE`; dấu hiệu xấu là `type: ALL`, `rows` rất lớn, `Using filesort`, `Using temporary`.
- Phía ứng dụng: bật đếm số query mỗi request (Hibernate statistics) để bắt N+1.

Cần nhớ: một query chạy 10 ms nhưng gọi 50.000 lần mỗi phút có thể tốn hơn một query chạy 5 giây. Xem tổng chi phí, không chỉ query chậm nhất.

**Câu đào sâu:**

- *How do you add an index to a large table in production without downtime?* → MySQL 8 can add most indexes online with ALGORITHM=INPLACE, LOCK=NONE. For very large tables or risky changes, use an online schema change tool, and run it at low traffic.
  VI: MySQL 8 có thể thêm phần lớn index trực tuyến với ALGORITHM=INPLACE, LOCK=NONE. Với bảng rất lớn hoặc thay đổi rủi ro, dùng công cụ thay đổi schema trực tuyến và chạy lúc ít traffic.
- *Why would a query suddenly become slow without any code change?* → The data grew past a point where the plan changed, statistics went stale, or a parameter value is very skewed. Run ANALYZE TABLE and compare the EXPLAIN output.
  VI: Dữ liệu tăng qua một ngưỡng khiến kế hoạch thay đổi, thống kê bị cũ, hoặc một giá trị tham số bị lệch rất nhiều. Chạy ANALYZE TABLE và so sánh kết quả EXPLAIN.
- *When do you add a replica instead of fixing queries?* → When reads are healthy queries that simply exceed one server. A replica does not fix a bad query; it just moves the problem.
  VI: Khi các truy vấn đọc đã tốt nhưng vượt sức một máy. Replica không sửa được query tồi, nó chỉ chuyển vấn đề sang chỗ khác.

### Hàng đợi bị dồn, consumer chậm, message vào DLQ

**Q:** The queue backlog keeps growing and messages end up in the dead-letter queue. How do you handle it?

**Trả lời:** Tôi tách hai câu hỏi. Một: consumer chậm hay producer tăng đột biến? So sánh tốc độ vào và tốc độ xử lý. Nếu consumer chậm thì xem mỗi message tốn bao lâu và chờ gì (database, API ngoài); có thể scale consumer, nhưng chỉ khi tài nguyên phía sau chịu được. Hai: vì sao message vào DLQ? Đọc vài message trong DLQ cùng log lỗi: nếu là lỗi dữ liệu thì retry bao nhiêu cũng vô ích, phải sửa dữ liệu hoặc code; nếu là lỗi tạm thời đã qua thì redrive về hàng đợi chính. Consumer phải idempotent để xử lý lại an toàn.

*"I split it into two questions. First, is the consumer slow or did the producer spike? I compare the incoming rate with the processing rate. If the consumer is slow, I check how long each message takes and what it waits on, like the database or an external API; I can scale consumers, but only if what's behind them can take it. Second, why do messages land in the DLQ? I read a few of them with the error logs: if it's a data error, retrying will never help and I need to fix the data or the code; if it was a temporary failure that's over, I redrive them to the main queue. Consumers must be idempotent so reprocessing is safe."*

**Cách điều tra:**

- Metric hàng đợi: số message đang chờ, tuổi của message cũ nhất (`ApproximateAgeOfOldestMessage` với SQS, consumer lag với Kafka), số message trong DLQ.
- Consumer: thời gian xử lý mỗi message, tỷ lệ lỗi, số lần nhận lại (`receiveCount`).
- DLQ: đọc mẫu message và lỗi tương ứng theo message id; phân loại lỗi tạm thời và lỗi vĩnh viễn.
- Hay gặp: "poison message" làm consumer lỗi mãi, visibility timeout ngắn hơn thời gian xử lý khiến message bị nhận hai lần.

Cần nhớ: cảnh báo theo tuổi message cũ nhất, không chỉ theo số lượng. DLQ không có ai đọc thì chỉ là nơi dữ liệu biến mất lặng lẽ.

**Câu đào sâu:**

- *Why must a consumer be idempotent?* → Queues deliver at least once: a timeout or redelivery means the same message can arrive twice. Record processed message ids or use a unique business key so a repeat has no effect.
  VI: Hàng đợi giao ít nhất một lần: timeout hay giao lại nghĩa là cùng một message có thể đến hai lần. Lưu id message đã xử lý hoặc dùng khoá nghiệp vụ duy nhất để lần lặp lại không có tác dụng.
- *What is visibility timeout and how can it cause duplicates?* → After a consumer receives a message, it's hidden for that time. If processing takes longer, the message becomes visible and another consumer takes it too. Set it above the worst processing time or extend it while working.
  VI: Sau khi consumer nhận message, message bị ẩn trong khoảng thời gian đó. Nếu xử lý lâu hơn, message hiện lại và consumer khác cũng nhận nó. Đặt giá trị lớn hơn thời gian xử lý tệ nhất hoặc gia hạn trong lúc xử lý.
- *How do you keep order for one customer while scaling consumers?* → Partition by customer: a Kafka key or an SQS FIFO message group id keeps one customer's messages in order while different customers run in parallel.
  VI: Phân vùng theo khách hàng: key của Kafka hoặc message group id của SQS FIFO giữ thứ tự cho từng khách hàng, trong khi các khách hàng khác nhau chạy song song.

### Retry storm và lỗi dây chuyền

**Q:** One slow service brings down the whole system. What happened and how do you prevent it?

**Trả lời:** Service B chậm, service A chờ B nên giữ thread và connection lâu hơn, rồi A cũng hết thread. Tệ hơn, mọi client đều retry ngay lập tức, nên lượng request vào B nhân lên gấp vài lần đúng lúc B yếu nhất. Đó là lỗi dây chuyền và retry storm. Để chặn, mỗi lời gọi cần timeout ngắn hơn timeout của bên gọi; retry có giới hạn, backoff theo cấp số nhân và jitter, chỉ cho lỗi tạm thời; circuit breaker mở khi tỷ lệ lỗi cao để trả lỗi nhanh hoặc dữ liệu dự phòng; và bulkhead giới hạn số lời gọi đồng thời tới mỗi service.

*"Service B gets slow, service A waits on it and holds threads and connections longer, and then A runs out of threads too. Worse, every client retries immediately, so traffic to B multiplies just when B is weakest. That's a cascading failure and a retry storm. To prevent it, every call needs a timeout shorter than its caller's; retries are limited, with exponential backoff and jitter, and only for transient errors; a circuit breaker opens when the error rate is high so we fail fast or return a fallback; and a bulkhead caps concurrent calls to each dependency."*

**Cách điều tra:**

- Dấu hiệu: số request vào service B tăng gấp nhiều lần dù traffic người dùng không đổi; nhiều lớp cùng retry.
- Trace: một request người dùng sinh ra nhiều lời gọi lặp tới cùng một service.
- Metric Resilience4j: trạng thái circuit breaker, số lần retry, số lời gọi bị bulkhead từ chối.
- Kiểm tra cấu hình timeout từng lớp: gateway → A → B; timeout bên trong phải ngắn hơn bên ngoài.

Cần nhớ: chỉ retry ở một lớp. Ba lớp mỗi lớp retry ba lần là 27 lời gọi cho một request.

**Câu đào sâu:**

- *Why add jitter to backoff?* → Without it, all clients that failed together retry at the same moments and hit the service in waves. Random jitter spreads the retries out.
  VI: Không có jitter, mọi client lỗi cùng lúc sẽ retry vào cùng thời điểm và dội vào service theo từng đợt. Jitter ngẫu nhiên giúp trải đều các lần retry.
- *Which errors should not be retried?* → Client errors like 400, 401, 403, 404 and 422, and non-idempotent operations without an idempotency key. Retry timeouts, 503 and connection errors.
  VI: Lỗi phía client như 400, 401, 403, 404, 422, và thao tác không idempotent khi không có idempotency key. Nên retry timeout, 503 và lỗi kết nối.
- *What's a good fallback when the recommendation service is down?* → Degrade gracefully: show popular items from a cache or hide the section. The checkout must keep working without it.
  VI: Giảm chức năng một cách êm: hiện sản phẩm phổ biến từ cache hoặc ẩn phần đó. Thanh toán vẫn phải chạy được khi không có nó.

### Một người dùng thấy dữ liệu sai hoặc của người khác

**Q:** A user reports seeing wrong data, or someone else's data. How do you investigate?

**Trả lời:** Nếu có khả năng lộ dữ liệu của người khác thì đây là sự cố bảo mật: tôi báo ngay theo quy trình và tắt tính năng hoặc cache liên quan trước khi điều tra. Sau đó lấy thời điểm, user id và request cụ thể, theo trace để xem dữ liệu đến từ đâu. Ba nguyên nhân hay gặp: cache key thiếu user hay tenant id nên mọi người dùng chung một bản; `ThreadLocal` chứa thông tin người dùng không được xoá, nên thread trong pool mang context của request trước; và biến instance trong một bean singleton bị nhiều request ghi đè. Ngoài ra còn race condition khi hai request cập nhật cùng một bản ghi.

*"If someone else's data might be exposed, it's a security incident: I report it through the process right away and disable the related feature or cache before investigating. Then I take the time, user id and exact request, and follow the trace to see where the data came from. Three causes are common: a cache key missing the user or tenant id, so everyone shares one entry; a ThreadLocal holding user context that's never cleared, so a pooled thread carries the previous request's context; and an instance field in a singleton bean overwritten by concurrent requests. Race conditions on the same record are another."*

**Cách điều tra:**

- Cache: xem key thực tế (`@Cacheable(key = ...)`), có user hay tenant id không; thử xoá cache và tái hiện.
- ThreadLocal: tìm `ThreadLocal.set` không có `remove()` trong `finally`; lỗi chỉ xuất hiện khi có tải là dấu hiệu.
- Bean singleton: tìm field có thể thay đổi trong `@Service`, `@Component`, `@Controller`.
- Database: audit log hoặc cột `updated_by`, `updated_at` để thấy ai ghi giá trị sai và lúc nào.

Cần nhớ: lỗi "chỉ thỉnh thoảng, chỉ khi đông người" gần như luôn là trạng thái dùng chung giữa các thread.

**Câu đào sâu:**

- *How do you enforce tenant isolation beyond application code?* → Filter every query by tenant automatically, for example a Hibernate filter or a repository base class, add tests for cross-tenant access, and consider row-level security or a schema per tenant.
  VI: Tự động lọc mọi query theo tenant, ví dụ dùng Hibernate filter hoặc repository dùng chung, thêm test cho truy cập chéo tenant, và cân nhắc row-level security hoặc schema riêng cho mỗi tenant.
- *Why is ThreadLocal risky with virtual threads or async code?* → Work can move between threads, so the value may be missing where you need it. Pass context explicitly or use a supported propagation mechanism such as scoped values or Micrometer context propagation.
  VI: Công việc có thể chuyển giữa các thread, nên giá trị có thể không có ở nơi cần. Hãy truyền context tường minh hoặc dùng cơ chế truyền được hỗ trợ như scoped values hoặc Micrometer context propagation.
- *What goes in the incident report for a data exposure?* → Which users and data were affected, for how long, how it was detected and stopped, the root cause, who must be notified, and the fixes.
  VI: Người dùng và dữ liệu nào bị ảnh hưởng, trong bao lâu, phát hiện và chặn thế nào, nguyên nhân gốc, cần thông báo cho ai, và các bước sửa.

### API bên thứ ba thỉnh thoảng timeout

**Q:** A third-party API times out a few percent of the time. How do you deal with it?

**Trả lời:** Trước hết đo cho rõ: tỷ lệ timeout, phân bố độ trễ (p99 của họ bao nhiêu), có theo giờ trong ngày không, và lỗi nằm ở bước kết nối hay bước đọc. Sau đó thiết lập timeout dựa trên p99 thực tế, retry có giới hạn và backoff cho thao tác idempotent, circuit breaker khi tỷ lệ lỗi cao. Với thao tác thay đổi dữ liệu như tạo đơn hay thanh toán, timeout không có nghĩa là thất bại: phải gửi kèm idempotency key hoặc mã tham chiếu riêng, và khi timeout thì tra trạng thái trước khi gửi lại. Nếu không cần kết quả ngay thì chuyển sang xử lý bất đồng bộ qua hàng đợi. Cuối cùng là đưa số liệu cho bên thứ ba để họ kiểm tra phía họ.

*"First I measure: the timeout rate, their latency distribution and p99, whether it depends on the time of day, and whether it fails on connect or on read. Then I set timeouts from the real p99, limited retries with backoff for idempotent calls, and a circuit breaker for high error rates. For calls that change data, like creating an order or a payment, a timeout doesn't mean failure: send an idempotency key or our own reference, and on timeout check the status before sending again. If the result isn't needed immediately, move the call to a queue and process it asynchronously. And I share the numbers with the provider so they can check their side."*

**Cách điều tra:**

- Metric phía client: `http.client.requests` theo host, status và phân vị; tách connect timeout và read timeout.
- Log đầy đủ request id, mã tham chiếu và thời gian của mỗi lời gọi để đối chiếu với bên thứ ba.
- Mạng: DNS, giới hạn connection của HTTP client (pool cạn cũng trông như timeout), NAT hoặc proxy.
- Đối soát định kỳ để bắt các giao dịch có trạng thái lệch giữa hai bên.

Cần nhớ: timeout trên một thao tác ghi là trạng thái "chưa biết", không phải "thất bại". Trả lời phải có bước tra trạng thái và đối soát.

**Câu đào sâu:**

- *How do you choose the timeout value?* → From data: a bit above the provider's normal p99, and always shorter than our own caller's timeout so we can still respond. Never leave the library default, which may be infinite.
  VI: Dựa vào số liệu: cao hơn một chút so với p99 bình thường của bên cung cấp, và luôn ngắn hơn timeout của bên gọi mình để mình còn kịp trả lời. Đừng để mặc định của thư viện, có thể là vô hạn.
- *The HTTP client's own connection pool is full. How does that look?* → Like timeouts, but the time is spent waiting for a pooled connection before the request is even sent. Check the client's pool metrics and its max connections per route.
  VI: Trông giống timeout, nhưng thời gian bị tốn để chờ lấy connection trong pool trước khi request kịp gửi đi. Kiểm tra metric pool của HTTP client và giới hạn connection cho mỗi route.
- *How do you test this behaviour?* → Use WireMock or Toxiproxy to inject delays, errors and dropped connections in integration tests, and verify timeouts, retries and the circuit breaker.
  VI: Dùng WireMock hoặc Toxiproxy để giả lập độ trễ, lỗi và mất kết nối trong integration test, rồi kiểm tra timeout, retry và circuit breaker.

### Viết postmortem và phòng ngừa lặp lại

**Q:** After an incident is resolved, what do you do?

**Trả lời:** Tôi viết postmortem không đổ lỗi trong vài ngày, khi mọi người còn nhớ rõ. Nội dung gồm: tóm tắt và mức ảnh hưởng (bao nhiêu người dùng, bao lâu, có mất dữ liệu không), dòng thời gian từ lúc bắt đầu, phát hiện, giảm ảnh hưởng tới khi khắc phục, nguyên nhân gốc và các yếu tố góp phần, điều gì đã làm tốt và điều gì chưa, và danh sách việc cần làm có người phụ trách và hạn chót. Câu hỏi quan trọng nhất không phải "ai làm sai" mà là "vì sao hệ thống cho phép lỗi này xảy ra và vì sao mình phát hiện chậm". Sau đó theo dõi cho tới khi các việc đó thật sự xong.

*"I write a blameless postmortem within a few days, while memories are fresh. It covers a summary and the impact, how many users, how long, and whether data was lost; a timeline from start to detection, mitigation and resolution; the root cause and contributing factors; what went well and what didn't; and action items with owners and due dates. The key question isn't who made the mistake but why the system allowed it and why we detected it late. Then I follow up until those actions are actually done."*

**Cách điều tra:**

- Dòng thời gian lấy từ dữ liệu: cảnh báo, deploy, tin nhắn trong kênh xử lý sự cố, log.
- Đo hai con số: thời gian phát hiện (từ lúc bắt đầu tới lúc có người biết) và thời gian khắc phục.
- Hỏi "vì sao" nhiều lần cho tới khi chạm tới quy trình hay hệ thống, không dừng ở một người.
- Việc cần làm chia ba loại: phát hiện sớm hơn (cảnh báo), giảm ảnh hưởng nhanh hơn (runbook, feature flag), ngăn lặp lại (test, giới hạn, thiết kế).

Cần nhớ: postmortem không có việc cần làm cụ thể, có người phụ trách thì chỉ là một bản tường thuật.

**Câu đào sâu:**

- *Why blameless?* → If people fear blame, they hide details and the real causes stay hidden. Assume everyone acted reasonably with what they knew, and fix the system that let it happen.
  VI: Nếu sợ bị đổ lỗi, mọi người sẽ giấu chi tiết và nguyên nhân thật vẫn bị che. Hãy giả định mọi người đã hành động hợp lý với thông tin họ có, và sửa hệ thống đã để lỗi xảy ra.
- *What is a runbook and when do you write one?* → A short step-by-step guide for a known alert: what it means, how to check, how to mitigate. Write one whenever an alert is added or an incident shows the steps weren't obvious.
  VI: Hướng dẫn ngắn từng bước cho một cảnh báo đã biết: nó nghĩa là gì, kiểm tra thế nào, giảm ảnh hưởng ra sao. Viết mỗi khi thêm cảnh báo hoặc khi một sự cố cho thấy các bước không hiển nhiên.
- *How do SLOs help after an incident?* → An SLO, like 99.9% of requests under 500 ms, turns "it felt bad" into numbers. The error budget tells the team when to pause features and spend time on reliability.
  VI: SLO, ví dụ 99,9% request dưới 500 ms, biến cảm giác "có vẻ tệ" thành con số. Error budget cho đội biết khi nào nên tạm dừng tính năng mới để dành thời gian cho độ ổn định.
