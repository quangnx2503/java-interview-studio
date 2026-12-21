### HashMap hoạt động thế nào?

- *Why is the table size always a power of two?* → The bucket index is `hash & (n - 1)`, which is a cheap bit mask that works only for powers of two. It also makes resizing simple: each entry either stays or moves by exactly the old capacity.
- *What happens to the hash before it is used?* → `hashCode()` is spread with `h ^ (h >>> 16)` so the high bits affect the index. Otherwise keys that differ only in high bits would collide in a small table.
- *When does a bucket become a tree and when does it go back?* → A bucket turns into a red-black tree when it has 8 or more entries and the table has at least 64 buckets. It goes back to a list at 6 or fewer after resizing or removal. This limits the worst case from O(n) to O(log n).
- *What breaks if a key is mutated after being put?* → Its hash changes, so `get` looks in another bucket and the entry becomes unreachable (a memory leak). Use immutable keys such as `String` or `Long`.

### synchronized, volatile, ReentrantLock và Atomic

- *What does reentrant mean?* → A thread that holds the lock can acquire it again without blocking itself. Both `synchronized` and `ReentrantLock` keep a hold count and release only when it returns to zero.
- *When do I choose `ReentrantLock` over `synchronized`?* → When I need `tryLock` with a timeout, interruptible waiting, fairness, or several conditions. Otherwise `synchronized` is simpler and cannot be forgotten to unlock.
- *How does `AtomicInteger` work without a lock?* → It uses compare-and-swap (CAS): the CPU writes a new value only if the current value is still the expected one, and the code retries if not. It is fast under low contention.
- *What is the ABA problem?* → A value changes from A to B and back to A, so CAS thinks nothing happened. `AtomicStampedReference` adds a version number to detect it.
- *When is `LongAdder` better than `AtomicLong`?* → Under heavy write contention, because it spreads updates over several cells and sums them on read. Reads are a bit slower and not a single atomic snapshot.

### Thread pool và ExecutorService

- *What is the order in which a `ThreadPoolExecutor` uses its resources?* → First it starts threads up to `corePoolSize`, then it fills the queue, and only when the queue is full does it add threads up to `maximumPoolSize`. Past that it applies the rejection policy.
- *Why avoid `Executors.newFixedThreadPool` in production?* → It uses an unbounded queue, so under load tasks pile up and memory grows until `OutOfMemoryError`. Create a `ThreadPoolExecutor` with a bounded queue and an explicit rejection policy.
- *How do I size a pool?* → For CPU-bound work about the number of cores. For I/O-bound work more, roughly `cores * (1 + wait time / compute time)`, then measure. Separate pools per kind of work so a slow dependency cannot starve the rest.
- *What happens to an exception thrown inside a task?* → With `submit` it is stored in the `Future` and thrown only on `get()`, so it can be silently lost. With `execute` it reaches the thread's uncaught exception handler.
- *What do virtual threads change?* → They are cheap threads managed by the JVM, so blocking I/O no longer needs a big pool: one virtual thread per task is fine. They do not help CPU-bound work, and pinning inside `synchronized` blocks can reduce the benefit.

### CompletableFuture

- *`thenApply` vs `thenCompose`?* → `thenApply` maps a result with a function returning a plain value. `thenCompose` is for a function that itself returns a `CompletableFuture`, and it flattens it (like `flatMap`).
- *Which thread runs my callbacks when I do not pass an executor?* → The common `ForkJoinPool`, or the thread that completes the future for non-async variants. Blocking calls there can starve it, so pass a dedicated executor for I/O.
- *How do I handle errors?* → `exceptionally` recovers with a fallback value, `handle` sees both result and error, and `whenComplete` observes without changing the outcome. Without one of them the error is hidden until `join`.
- *How do I run calls in parallel and wait for all?* → Start each as a `CompletableFuture`, then `CompletableFuture.allOf(...).join()` and read each result. Add `orTimeout` or `completeOnTimeout` so one slow call cannot block forever.

### Bộ nhớ JVM và GC

- *How does the GC decide an object is garbage?* → By reachability from GC roots (thread stacks, static fields, JNI references). An object that cannot be reached is collectable even if it points to others, so cycles are not a problem.
- *Why are there young and old generations?* → Most objects die young, so collecting a small young area often is cheap. Survivors are promoted to the old generation, which is collected less often.
- *What is the difference between a minor GC, a major GC and a full GC?* → A minor GC cleans the young generation. A major GC cleans the old generation. A full GC cleans the whole heap including Metaspace and usually pauses the application longest.
- *What would you check first for a slow application with high GC time?* → GC logs for pause time and frequency, then a heap histogram or heap dump to find what grows. Often the cause is a leak (a static map or cache with no limit), not the wrong collector.
- *G1 vs ZGC?* → G1 balances throughput and pause time and is the default. ZGC targets very short pauses (milliseconds) on large heaps with more CPU overhead.
- *What is the difference between heap and Metaspace?* → Heap holds objects. Metaspace holds class metadata in native memory and grows until a limit. A leak there usually comes from class loaders that are never released.

### Checked và unchecked exception

- *Why does Spring roll back only on unchecked exceptions by default?* → `@Transactional` rolls back on `RuntimeException` and `Error`. A checked exception commits unless I set `rollbackFor`, so I list it explicitly when the business rule requires a rollback.
- *Should I catch `Exception` or `Throwable`?* → Rarely. Catch the narrowest type I can handle. Catching `Throwable` also catches `OutOfMemoryError`, which I cannot recover from.
- *What does try-with-resources do with exceptions?* → It closes resources in reverse order. If the body and `close()` both throw, the body exception is kept and the other is added as a suppressed exception, readable with `getSuppressed()`.
- *What is a good way to wrap exceptions across layers?* → Convert a low-level exception into a domain one and keep the original as the cause. Do not log and rethrow at every layer, because the same error shows up many times.

### Tính năng Java 8 đến 21 hay dùng

- *Why must variables used in a lambda be effectively final?* → The lambda copies the value, so a later change would not be seen. The compiler forbids it to avoid confusing bugs and thread problems.
- *Is a parallel stream always faster?* → No. It uses the common `ForkJoinPool`, has overhead splitting and merging, and a blocking task can starve other parallel work. It helps only for large CPU-bound data with no shared state.
- *Why use `Optional` as a return type but not as a field or parameter?* → It makes the "may be empty" case explicit for the caller. As a field or parameter it adds wrapping, is not serializable and is clumsy to call.
- *What is a record and what does it not give me?* → A compact immutable data class with constructor, accessors, `equals`, `hashCode` and `toString`. It cannot extend a class or have mutable fields, so it does not replace JPA entities that need setters or a no-arg constructor.
- *What does a sealed interface give me?* → It lists the allowed implementations, so a `switch` over them can be checked as exhaustive by the compiler. It is good for modelling a closed set of cases such as a payment result.

### IoC và Dependency Injection

- *Constructor vs field vs setter injection?* → Constructor injection makes dependencies required and fields `final`, so the object is always valid and easy to test without Spring. Field injection hides dependencies and needs reflection. Setter injection is for optional dependencies.
- *What does the container do when there are two beans of the same type?* → It fails with `NoUniqueBeanDefinitionException` unless I mark one `@Primary`, use `@Qualifier`, or match by the parameter name.
- *How is DI different from the service locator pattern?* → With DI the container pushes dependencies in and the class does not know about the container. With a locator the class asks for them, which couples it to the locator and hides what it needs.
- *How do I inject a prototype bean into a singleton?* → Injecting it directly gives one instance for the whole life of the singleton. Use `ObjectProvider<T>`, a lookup method, or a scoped proxy to get a new instance on each use.

### Bean scope, và singleton có thread-safe không?

- *If singleton beans are shared, how do I keep them safe?* → Keep them stateless: no mutable fields, only immutable dependencies. Put per-request state in method variables or a request-scoped bean.
- *What is the difference between a Spring singleton and the singleton pattern?* → A Spring singleton is one instance per container (per bean definition), not one per JVM or class loader. Two contexts can each have their own.
- *How does a request-scoped bean work inside a singleton?* → Spring injects a proxy that looks up the real bean for the current request on each call. Without the proxy the singleton would be created before any request exists.

### Bean lifecycle

- *Where do `@PostConstruct`, `InitializingBean` and a custom init method run relative to each other?* → In that order, after dependencies are injected and after `BeanPostProcessor.postProcessBeforeInitialization`. The proxy for AOP is usually created in `postProcessAfterInitialization`.
- *Why must I not call a transactional method of the same bean inside `@PostConstruct`?* → The proxy is not created yet at that point, so the annotation has no effect. Use an event such as `ApplicationReadyEvent` instead.
- *Are prototype beans destroyed by the container?* → No. Spring creates and wires them, then hands them over and does not call destroy callbacks, so the caller must release resources.

### Auto-configuration hoạt động thế nào?

- *How does Spring Boot know which auto-configuration classes to load?* → From `META-INF/spring/org.springframework.boot.autoconfigure.AutoConfiguration.imports` in each starter. `@EnableAutoConfiguration` imports them.
- *What makes an auto-configuration back off when I define my own bean?* → `@ConditionalOnMissingBean`. Others use `@ConditionalOnClass` (a library is on the classpath) and `@ConditionalOnProperty`.
- *How do I find out why a bean was or was not configured?* → Start with `--debug` or set `debug=true` to print the conditions report, or inspect the `/actuator/conditions` endpoint.
- *How do I exclude one auto-configuration?* → `@SpringBootApplication(exclude = X.class)` or the property `spring.autoconfigure.exclude`.

### @Transactional: propagation và isolation

- *Where does the transaction proxy start and commit?* → The proxy begins a transaction before the method, runs it, then commits if there was no rollback-only mark. The connection is bound to the thread, so work in another thread is outside the transaction.
- *Why can a `private` or `final` method not be transactional?* → The proxy overrides public methods of a subclass or interface. A private or final method cannot be overridden, so the call goes straight to the target with no transaction.
- *What is a rollback-only mark?* → If an inner `REQUIRED` method throws a runtime exception, the shared transaction is marked rollback-only even if the outer code catches it. The outer commit then fails with `UnexpectedRollbackException`.
- *Why is a long transaction a problem?* → It holds a database connection and locks, so the pool can run out and other requests wait. Do slow work (HTTP calls, file I/O) outside the transaction.

### AOP và proxy

- *Which cannot be advised: a call inside the same class, a `final` class, a private method?* → All three. Spring AOP works through proxies, so only calls that enter through the proxy are intercepted.
- *JDK proxy vs CGLIB: how does Spring choose?* → JDK proxies need an interface. CGLIB subclasses the class. Spring Boot uses CGLIB by default (`spring.aop.proxy-target-class=true`) so injection by class type works.
- *How can I make a self-call go through the proxy?* → Move the method to another bean, inject the bean itself (lazily), or use `AopContext.currentProxy()` with `exposeProxy`. Moving it is the cleanest.
- *In what order do several aspects run?* → By `@Order` (lower is outer). Around advice wraps the call, so the outermost aspect runs first on the way in and last on the way out.

### N+1 query trong JPA/Hibernate

- *Why does `EAGER` not solve N+1?* → `EAGER` only says to load the association, and for a JPQL query Hibernate still runs one extra select per row. It also loads data I may not need. Use `LAZY` plus a targeted fetch.
- *Fetch join vs `@EntityGraph` vs batch size?* → A fetch join loads parent and children in one query for that use case. `@EntityGraph` does the same without writing JPQL. `@BatchSize` turns N queries into N/size by loading ids in groups.
- *What is the problem with a fetch join and pagination?* → Joining a collection multiplies parent rows, so Hibernate paginates in memory (warning HHH000104) and can load everything. Page the parent ids first, then fetch their children.
- *What causes `LazyInitializationException`?* → Touching a lazy association after the session is closed, usually in the controller or serializer. Fetch what the response needs inside the transaction, or return a DTO.

### Circular dependency

- *Why does constructor injection fail on a cycle while setter injection may not?* → With constructors neither bean can be created before the other. With setters Spring can create a half-built bean and inject it, but Boot disables this by default (`allow-circular-references=false`).
- *What is the right fix?* → Treat the cycle as a design signal: extract the shared logic into a third bean, or publish an event instead of a direct call. `@Lazy` hides it and is a last resort.

### Index trong MySQL hoạt động thế nào?

- *Why is a B+ tree used instead of a hash index?* → It supports range queries, ordering and prefix matches, and keeps data sorted on disk with a small tree height. A hash index only supports equality.
- *Clustered vs secondary index in InnoDB?* → The clustered index is the table itself, ordered by primary key. A secondary index stores the key plus the primary key, so a lookup may need a second jump to the table (back to table).
- *What is a covering index?* → An index that contains every column the query needs, so MySQL answers from the index without touching the table. `EXPLAIN` shows `Using index`.
- *Why is a random UUID a poor primary key?* → Inserts land at random places in the clustered index, which causes page splits and a bigger index. An ordered id (auto increment, UUIDv7, snowflake) appends at the end.
- *When can MySQL ignore an index even if it exists?* → When a function or cast is applied to the column, with a leading wildcard `LIKE '%x'`, a type mismatch, or when the optimizer thinks the filter matches a large share of the table.
- *How do I read `EXPLAIN`?* → Check `type` (`ALL` is a full scan, `ref` or `range` are good), `key` (index used), `rows` (estimated scanned rows) and `Extra` (`Using filesort`, `Using temporary` are warnings).

### Isolation level và các hiện tượng đọc

- *What do dirty read, non-repeatable read and phantom read mean?* → Dirty read: seeing uncommitted data. Non-repeatable read: the same row read twice gives different values. Phantom: the same range query returns different rows because another transaction inserted or deleted.
- *How does MySQL InnoDB stop phantoms at `REPEATABLE READ`?* → Plain reads use a snapshot (MVCC), and locking reads use next-key locks (record lock plus gap lock). So it prevents most phantoms, unlike the SQL standard says.
- *What is MVCC?* → Multi-version concurrency control: each row keeps old versions in undo logs, and a transaction reads the version that was committed when its snapshot was taken, so readers do not block writers.
- *Why is `SERIALIZABLE` rarely used?* → It turns reads into locks, so throughput drops and deadlocks rise. I use row locks (`SELECT ... FOR UPDATE`) or optimistic versioning on the specific rows that need it.

### Deadlock trong DB xử lý thế nào?

- *How does the database resolve a deadlock?* → InnoDB detects the cycle and rolls back the transaction with the smaller cost, which gets error 1213. The application should retry it.
- *How do I reduce deadlocks?* → Always lock rows in the same order, keep transactions short, update by primary key or an indexed column, and avoid asking for locks after slow external calls.
- *How do I find the cause?* → `SHOW ENGINE INNODB STATUS` shows the latest deadlock with both statements and the locks held. Enable `innodb_print_all_deadlocks` to log all of them.

### Phân trang bảng lớn

- *Why is `OFFSET 1000000` slow?* → The database must read and discard a million rows before returning the page, so cost grows with the page number.
- *What is keyset (seek) pagination?* → Use the last seen key: `WHERE id > :last ORDER BY id LIMIT 20`. It uses the index and costs the same on every page, but cannot jump to page N.
- *How do I paginate on a non-unique sort column?* → Sort by the column plus a unique tie-breaker (`ORDER BY created_at, id`) and filter with a row comparison `(created_at, id) > (?, ?)`. Otherwise rows can repeat or be skipped.

### Cache với Redis

- *Cache penetration, breakdown and avalanche: what are they and how do I prevent each?* → Penetration: requests for keys that do not exist always hit the DB; cache null results briefly or use a Bloom filter. Breakdown: one hot key expires and many requests hit the DB; use a lock or refresh ahead. Avalanche: many keys expire together; add random jitter to the TTL.
- *How do I keep the cache and DB consistent?* → Cache-aside: read from cache, on miss read the DB and fill the cache; on write update the DB first and then delete the cache key. Accept a short window of stale data and set a TTL as a safety net.
- *Why delete the key on write instead of updating it?* → Two concurrent writers can set the cache in the wrong order and leave a stale value. Deleting is simpler and the next read refills it.
- *How does Redis persist data?* → RDB takes periodic snapshots (fast restart, may lose recent writes). AOF logs every write (less loss, larger file). Many setups use both. As a cache I may use neither.
- *Why is Redis fast with one thread?* → Data is in memory, the I/O is multiplexed with an event loop, and there are no lock costs. A single slow command such as `KEYS *` blocks everyone, so I use `SCAN`.

### Distributed lock bằng Redis

- *Why must I set an expiry on the lock?* → If the holder crashes, an expiry stops the lock from being held forever. The expiry must be longer than the work, or be extended by a watchdog.
- *How do I avoid releasing someone else's lock?* → Store a unique value (token) when acquiring (`SET key token NX PX ttl`) and release with a Lua script that deletes only if the value still matches.
- *Is a Redis lock safe for correctness?* → Not alone. A paused process can outlive its lock and write after another holder took over. Use a fencing token checked by the resource, or database constraints and versioning for what must be exact. A Redis lock is good for efficiency.
- *When would I use a database lock instead?* → When the data is already in that database: `SELECT ... FOR UPDATE` or optimistic versioning is safer and needs no extra system.

### Gọi service khác bị chậm hoặc chết thì sao?

- *Why is a timeout the first thing to set?* → Without it a slow dependency holds threads and connections until the caller runs out of them, and the failure spreads (cascading failure). Set connect and read timeouts on every remote call.
- *When is a retry harmful?* → When the operation is not idempotent, or when many callers retry at once and overload a service that is already struggling. Use limited retries, exponential backoff with jitter, and an idempotency key.
- *How does a circuit breaker work?* → It counts failures; past a threshold it opens and fails fast without calling. After a wait it goes half-open, lets a few calls through, and closes again if they succeed.
- *What is a bulkhead?* → Separate thread or connection pools per dependency, so one slow service cannot use all the capacity.
- *What fallback is acceptable?* → One that is honest and safe: cached data, a default, or a queued retry. Never fake success for something like a payment.

### SQS, RabbitMQ và Kafka

- *At-most-once, at-least-once and exactly-once: what do brokers really give?* → Most give at-least-once, so consumers must be idempotent. Exactly-once is limited to specific setups (such as Kafka transactions inside Kafka) and does not cover side effects like sending an email.
- *How does ordering work in Kafka?* → Only inside a partition. Messages with the same key go to the same partition, so I choose the key (for example order id) to keep related events in order.
- *What is a consumer group?* → Consumers in a group share the partitions of a topic, each partition read by one member, so I scale by adding consumers up to the number of partitions. A different group reads the same data independently.
- *What happens when a message keeps failing?* → Retry a limited number of times, then move it to a dead-letter queue for inspection, so one bad message does not block the rest.
- *How do I avoid losing a message between my database and the broker?* → Use the outbox pattern: write the event in the same transaction as the data, and a separate relay publishes it. This gives at-least-once delivery.

### Comparable và Comparator

- *When do I choose `Comparable` and when `Comparator`?* → `Comparable` defines one natural order inside the class (for example by id). A `Comparator` is an external order I can pass in, so I can have many (by name, by date) without changing the class.
- *What is the contract of `compareTo` that is easy to break?* → It must be consistent with `equals` when used in `TreeSet` or `TreeMap`: if `compareTo` returns 0 for two different objects, the tree treats them as duplicates and drops one.
- *How do I sort by several fields?* → Chain comparators: `Comparator.comparing(Order::getStatus).thenComparing(Order::getCreatedAt, Comparator.reverseOrder())`. Handle nulls with `nullsLast`.
- *Why not return `a - b` in a comparator for ints?* → The subtraction can overflow and give the wrong sign. Use `Integer.compare(a, b)`.

### Collection bất biến: List.of, Arrays.asList, unmodifiableList

- *Is `Collections.unmodifiableList(list)` really immutable?* → No, it is only a read-only view. If someone changes the original list, the view changes too. `List.copyOf` makes an independent immutable copy.
- *What does `Arrays.asList` allow?* → It is a fixed-size list backed by the array: `set` works and writes through to the array, but `add` and `remove` throw `UnsupportedOperationException`.
- *Can `List.of` hold null?* → No, it throws `NullPointerException` on null elements, and `contains(null)` also throws. It is also immutable.
- *Why prefer immutable collections for return values?* → The caller cannot change my internal state, and the object is safe to share between threads without copying.

### Tổng quan Collections: List, Set, Map, Queue

- *How do I choose between `ArrayDeque`, `LinkedList` and `PriorityQueue` for a queue?* → `ArrayDeque` for a plain FIFO queue or stack (fast, no null). `LinkedList` rarely. `PriorityQueue` when I always need the smallest or largest element next.
- *What is the difference between `fail-fast` and `weakly consistent` iterators?* → Fail-fast iterators (`ArrayList`) throw `ConcurrentModificationException` when the collection changes. Concurrent collections iterate over a snapshot or tolerate changes without throwing.
- *Which collection keeps insertion order and which keeps sorted order?* → `LinkedHashMap` and `LinkedHashSet` keep insertion order. `TreeMap` and `TreeSet` keep sorted order. `HashMap` and `HashSet` guarantee no order.
- *Which Map would I use for an LRU cache?* → `LinkedHashMap` with access order and an overridden `removeEldestEntry`.

### HashMap, Hashtable và ConcurrentHashMap khác gì nhau?

- *Why is `Hashtable` considered legacy?* → It locks the whole table on every method, which scales badly, and it forbids null keys and values. `ConcurrentHashMap` is the modern choice.
- *How does `ConcurrentHashMap` stay thread-safe without one big lock?* → Reads are mostly lock-free, and writes use CAS on empty buckets and lock only the first node of a bucket, so different buckets update in parallel.
- *Is `map.get` then `map.put` safe in `ConcurrentHashMap`?* → No, the pair is not atomic. Use atomic methods such as `putIfAbsent`, `computeIfAbsent` or `merge`.

### Xử lý lỗi tập trung

- *How does `@ControllerAdvice` pick which handler runs?* → The most specific exception type wins. I add a handler for my domain exceptions and a general fallback for `Exception` that returns 500 without leaking internals.
- *What should an error response contain?* → A stable machine-readable code, a short message, the HTTP status, and a correlation id to find the logs. Never include stack traces or SQL.
- *Which status codes do I map to business errors?* → 400 for invalid input, 404 when not found, 409 for a conflict such as a duplicate or version mismatch, 422 for a rule violation, and 5xx only for real server faults.
- *Where do I log the error?* → Once, in the central handler, with the correlation id. Logging and rethrowing at every layer produces duplicates.

### Cấu hình theo môi trường

- *What is the order of precedence for Spring Boot properties?* → Command-line arguments override environment variables, which override `application-<profile>.yml`, which override the default `application.yml`. So a deployment can override settings without rebuilding.
- *How do I keep secrets out of the repository?* → Inject them through environment variables or a secret manager at deploy time. Never commit passwords, and keep placeholders in the config file.
- *Why use `@ConfigurationProperties` over many `@Value`?* → It binds a group of properties to a typed class, supports validation and defaults, and is easier to test.
- *Why must the same build run in every environment?* → Building once and changing only configuration guarantees that what I tested is what I deploy.

### Spring Security với JWT

- *Why is a JWT stateless and what is the price?* → The server verifies the signature and reads claims without a session store, which scales easily. The price: a token cannot be revoked before expiry unless I keep a deny list or use short lifetimes with refresh tokens.
- *Where is the token checked in the Spring Security flow?* → In a custom filter placed before `UsernamePasswordAuthenticationFilter`. It validates the token and puts an `Authentication` into the `SecurityContext`.
- *What claims must I validate?* → Signature, expiry (`exp`), issuer (`iss`) and audience (`aud`). Reject the `none` algorithm and fix the allowed algorithm instead of trusting the header.
- *Authentication vs authorization?* → Authentication proves who the caller is. Authorization decides what they may do, with roles or scopes, for example `@PreAuthorize("hasRole('ADMIN')")`.
- *Where should the front end store the token?* → An HTTP-only secure cookie is safer against script theft than local storage, but then I must protect against cross-site request forgery.

### Thiết kế REST API tốt

- *PUT vs PATCH vs POST?* → `PUT` replaces a resource and is idempotent. `PATCH` changes part of it. `POST` creates or runs an action and is not idempotent by default.
- *How do I make a POST safe to retry?* → Accept an idempotency key header and store the result of the first request under that key, so a repeat returns the same response.
- *How do I version an API?* → Put the version in the path (`/v1/orders`) or a header, and keep changes backward compatible (add fields, never repurpose them) so most clients do not need a new version.
- *Offset or cursor pagination in an API?* → Cursor (keyset) for large or changing data because it is stable and fast. Offset is simpler for small, static lists.
- *What does a good error contract look like?* → Consistent JSON with a code, message and details, proper HTTP status, and no internal details.

### Bảo mật luồng dữ liệu (secure data flow)

- *What do I protect at each layer?* → In transit with TLS, at rest with disk or column encryption, in logs by masking, and in access by least privilege and short-lived credentials.
- *Why hash passwords with bcrypt or argon2 rather than SHA-256?* → They are deliberately slow and use a salt, so brute force and rainbow tables are expensive. A fast hash lets attackers test billions of guesses.
- *How do I prevent SQL injection?* → Use parameterized queries or an ORM with bound parameters, never string concatenation. Validate input as defense in depth.
- *What personal data should never appear in logs?* → Passwords, tokens, full card numbers and personal identifiers. Mask or hash them before logging.

### Theo dõi hệ thống và xử lý sự cố production

- *What are the three pillars of observability?* → Metrics (numbers over time), logs (events), and traces (one request across services). Metrics tell me something is wrong, traces show where, logs show why.
- *Which metrics do I watch for a service?* → Rate, errors and duration (RED) for requests, plus saturation such as CPU, memory, thread pool and connection pool usage.
- *How do I find the cause when latency rises suddenly?* → Check recent deployments and traffic, then the dependency latency in traces, then the database (slow queries, locks) and resource saturation. Roll back first if a deploy matches.
- *What is a correlation id?* → An id created at the edge and passed through every service and log line, so I can follow one request across systems.
- *What makes a good alert?* → It signals user impact (error rate, latency), is actionable, and has a runbook. Alerts on every small cause cause fatigue.

### Scale một service thế nào?

- *Vertical vs horizontal scaling?* → Vertical adds resources to one machine and is simple but has a limit and a single point of failure. Horizontal adds instances behind a load balancer and needs stateless services.
- *What stops a service from scaling horizontally?* → State kept in memory (sessions, local caches, local files), sticky assumptions, and a shared bottleneck such as a single database.
- *Where is the bottleneck usually?* → The database. I add caching, read replicas, indexes and queues before sharding, and I measure first.
- *How do queues help scaling?* → They absorb bursts and let workers process at their own pace (load leveling), and I scale consumers by queue depth.

### Synchronous hay asynchronous giữa các service?

- *When do I choose asynchronous messaging over a direct call?* → When the caller does not need the result immediately, when the work is slow or spiky, or when I want services to keep working while another is down.
- *What new problems does async bring?* → Duplicate messages, ordering, harder debugging and eventual consistency. I need idempotent consumers, correlation ids and dead-letter queues.
- *Why can chained synchronous calls reduce availability?* → The availability multiplies: if each of five services is 99.9%, the chain is about 99.5%, and latency adds up.

### Khi nào dùng MongoDB thay MySQL?

- *What does a document store do better?* → It stores nested data that changes shape without migrations and reads a whole aggregate in one lookup. It fits catalogs, content and event data.
- *What do I give up?* → Joins and multi-document transactions are weaker or costlier, and the schema is enforced only by my code, so data quality needs discipline.
- *How do I decide?* → Follow the access pattern: strongly relational data with transactions and reporting goes to MySQL. Flexible, aggregate-shaped, read-heavy data may fit MongoDB.

### Composite index và quy tắc leftmost prefix

- *Why does column order in a composite index matter?* → The index is sorted by the first column, then the second within it. A query can use it only from the left: `(a, b, c)` helps `a`, `a, b` and `a, b, c`, but not `b` alone.
- *How do I order columns?* → Equality columns first, then the range column, and put the more selective column earlier when equal. A range condition stops the use of columns after it.
- *Can one composite index replace several single indexes?* → Often yes for queries that share the leftmost columns, and it costs fewer writes than many separate indexes.

### Unit test và integration test

- *What belongs in a unit test and what in an integration test?* → A unit test checks one class with dependencies mocked and runs in milliseconds. An integration test checks real wiring such as the repository with a database, or the HTTP layer.
- *How do I test a repository without sharing state between tests?* → Use Testcontainers with a real database, wrap each test in a transaction that rolls back or reset data in setup, and never rely on test order.
- *What do I mock and what not?* → Mock slow or external boundaries (HTTP clients, message brokers). Do not mock the class under test or simple value objects.
- *`@SpringBootTest` vs a slice test?* → `@SpringBootTest` loads the whole context and is slow. Slices such as `@WebMvcTest` or `@DataJpaTest` load only the layer I test.

### API gateway làm gì?

- *What should stay out of the gateway?* → Business logic. It handles cross-cutting concerns such as routing, authentication, rate limiting and TLS, otherwise it becomes a bottleneck and a monolith.
- *What is the risk of a gateway?* → It is a single entry point: it must be highly available, scaled horizontally, and kept fast.
- *Gateway vs BFF?* → A gateway is generic for all clients. A backend-for-frontend is tailored to one client type (web, mobile) and shapes responses for it.
