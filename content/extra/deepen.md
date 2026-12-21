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

### hashmap-hoat-dong-the-nao
- *Why can two different keys have the same hashCode?* → `hashCode()` is an `int`, so there are only 2^32 possible values while the number of possible keys is unlimited, so collisions are unavoidable (the pigeonhole principle). For example `"Aa"` and `"BB"` both hash to 2112. Even different hashes can land in the same bucket, because the index uses only the low bits: `hash & (n - 1)`. That is why HashMap always confirms the key with `equals` inside the bucket.
- *Why is the default load factor 0.75?* → It is a trade-off between memory and speed. A lower value wastes space on empty buckets; a higher value makes buckets longer and lookups slower. At 0.75 the expected bucket length stays well below one.
- *Why does HashMap allow one null key?* → `null` gets hash 0 and always goes to bucket 0, so it needs no `hashCode()` call. ConcurrentHashMap forbids null because `get` returning null could not tell "missing" from "mapped to null" without a race.

### hashmap-hashtable-va-concurrenthashmap-khac-gi-nhau
- *What can go wrong when two threads write a plain HashMap?* → Updates can be lost, size can be wrong, and a concurrent resize can corrupt the bucket links. Before Java 8 that could even create a cycle and an infinite loop in `get`.
- *Why does ConcurrentHashMap not allow null keys or values?* → In a concurrent map `get(k) == null` would be ambiguous: missing, or mapped to null? Checking with `containsKey` afterwards is not atomic, so null is simply forbidden.

### concurrentmodificationexception-va-fail-fast
- *How does the iterator detect the change?* → The collection increments `modCount` on every structural change. The iterator stores the value when it is created and compares it on each `next()`; a mismatch throws.
- *Why does iterator.remove() not throw?* → It removes the element and updates the iterator's expected count at the same time, so the iterator stays consistent with the collection.
- *Is fail-fast a thread-safety guarantee?* → No. It is best-effort and can miss races. For concurrent use choose `ConcurrentHashMap` (weakly consistent iterators) or `CopyOnWriteArrayList` (iterates over a snapshot, good when reads far outnumber writes).
- *Why can removing in a for-each loop sometimes not throw?* → If you remove the second-to-last element, `hasNext()` returns false before the check runs, so the loop just ends silently and skips the last element. That is why you should never rely on the exception.

### arraylist-va-linkedlist
- *Why is ArrayList usually faster even for inserts in the middle?* → Shifting elements is a single memory copy over contiguous data that the CPU cache handles well, while LinkedList must chase pointers node by node to find the position, with a cache miss at almost every step.

### hashset-linkedhashset-treeset-va-hashmap-linkedhashmap-treem
- *Why is TreeMap O(log n) and not O(1)?* → It keeps keys sorted in a red-black tree, a balanced binary search tree whose height stays about log n. The ordering is what buys range queries such as `subMap`, `headMap` and `floorKey`.

### synchronized-volatile-reentrantlock-va-atomic
- *Why is count++ not atomic?* → It is three steps: read, add one, write back. Two threads can read the same value and both write value + 1, so one increment is lost.
- *Why is volatile enough for a stop flag but not for a counter?* → A flag is a single write read by others, so visibility is all that is needed. A counter needs read-modify-write as one step, which volatile does not provide.

### thread-pool-va-executorservice
- *Why reuse threads instead of creating one per task?* → A platform thread maps to an OS thread with its own stack (often about 1 MB) and costly creation. Reusing a bounded set also caps concurrency, so load spikes queue up instead of exhausting memory and CPU.
- *Why does the pool fill the queue before adding threads beyond core size?* → The design assumes core threads are enough for steady load and the queue absorbs short bursts. Extra threads are a last resort when the queue is full. With an unbounded queue the max size is never reached.

### completablefuture
- *Why is CompletableFuture better than a plain Future?* → A `Future` can only be checked or blocked on with `get()`. CompletableFuture can be chained, combined and given error handling and timeouts without blocking a thread at each step.

### bo-nho-jvm-va-gc
- *Why does GC stop the application at all?* → To find live objects safely the collector needs a consistent view of references. Modern collectors do most work concurrently and pause only briefly at safepoints; ZGC keeps pauses around a millisecond.
- *Can Java leak memory if GC exists?* → Yes. GC frees only unreachable objects. Anything still referenced, such as a growing static map, an unbounded cache, listeners never removed or ThreadLocal values in pooled threads, stays forever.

### vi-sao-string-bat-bien-immutable
- *How is String made immutable?* → The class is `final`, the internal `byte[]` is `private final` and never exposed, and every method that seems to modify returns a new String.
- *Why does immutability matter for security?* → Strings carry file paths, URLs, class names and SQL. If they were mutable, code could validate a value and then have it changed by another reference before it is used.
- *Why can the hash code be cached?* → The content never changes, so the hash computed the first time stays correct. That makes String a fast HashMap key.
- *What does the String pool save, and what does intern() do?* → Equal literals share one object, so many repeated strings cost memory once. `intern()` returns the pooled copy, which can reduce memory for many duplicate values but costs a lookup.

### string-stringbuilder-va-stringbuffer
- *Why is += on a String in a loop O(n squared)?* → Each iteration creates a new String and copies all characters so far, so the total copied grows with the square of the length. StringBuilder appends into a buffer that grows by doubling, so the total is linear.

### checked-va-unchecked-exception
- *Why do many teams avoid checked exceptions in modern Java?* → They force every layer to declare or wrap them, leak implementation details into signatures, and do not work with lambdas and streams. Unchecked exceptions with one central handler keep code simpler.

### stream-api
- *Why is a stream usable only once?* → A stream is a one-pass view over its source, not a container. It may be reading a file or a generator that cannot be rewound, so after a terminal operation it is closed; create a new stream from the source instead.

### threadlocal-va-ro-ri-bo-nho
- *Why is the key of ThreadLocalMap a weak reference but the value is not?* → If the ThreadLocal object is no longer used, the weak key lets it be collected. The value is still strongly referenced by the thread's map until the entry is cleaned, which is exactly the leak that `remove()` prevents.

### solid
- *Why does SOLID matter in a Spring service?* → It keeps change local: a new rule becomes a new bean implementing an interface instead of another branch in a big class, and constructor-injected interfaces make unit tests easy with mocks.
- *When is applying SOLID over-engineering?* → When every class gets an interface with one implementation and no second one is likely. Add the abstraction when a second variant or a test seam actually needs it.

### design-pattern-hay-hoi
- *Why prefer composition over inheritance?* → Inheritance ties the subclass to the parent's internals and fixes the behavior at compile time. Composition (Strategy, Decorator) lets you combine and swap behaviors at runtime and test each part alone.

### ioc-va-dependency-injection
- *Why is it called inversion of control?* → Normally your code controls creating and finding its dependencies. With IoC that control is inverted: the framework creates objects and calls your code, the "Hollywood principle": do not call us, we will call you.

### bean-scope-va-singleton-co-thread-safe-khong
- *Why is singleton the default scope?* → Most beans are stateless services, so one shared instance saves memory and creation time, and the container can fully manage and proxy it.

### aop-va-proxy
- *Why does Spring use proxies instead of weaving bytecode like AspectJ?* → Proxies need no special compiler or agent and work with plain Java, which covers most needs such as transactions. AspectJ weaving can advise self-calls, private methods and field access, but adds build complexity.

### n-1-query-trong-jpa-hibernate
- *Why does N+1 often go unnoticed until production?* → With a few rows in development the extra queries are fast. With real data the count grows with the result size, and each query adds a network round-trip, so a page that ran 10 queries now runs 1,000.

### xu-ly-loi-tap-trung
- *Why not return the exception message directly to the client?* → Internal messages can leak SQL, class names or data. Return a stable error code and a safe message, log the details with a trace id, and let the client use the code.

### spring-security-voi-jwt
- *How does the server verify a JWT without a database?* → The token carries header, claims and a signature. The server recomputes or verifies the signature with its secret (HS256) or the issuer's public key (RS256). If any claim was changed, the signature no longer matches.

### luong-request-trong-spring-mvc
- *Why have a single front controller?* → One entry point lets the framework apply mapping, conversion, validation, interceptors and error handling the same way for every endpoint, instead of each servlet doing it differently.

### vong-doi-entity-jpa-lazy-loading-va-dirty-checking
- *Why does dirty checking cost memory and CPU?* → Hibernate keeps a snapshot copy of every managed entity and compares all of them at flush. Loading thousands of entities in one transaction makes flush slow; use read-only transactions or projections for large reads.

### synchronized-volatile-reentrantlock-atomicinteger
- *Why is a volatile flag correct for stopping a thread?* → Only one thread writes it and others just need to see the new value, which volatile guarantees. Without volatile the loop may keep reading a cached false forever.
- *Why use tryLock with a timeout?* → So a thread does not wait forever: if it cannot get the lock in time it gives up, logs or retries, which also breaks potential deadlocks.
- *When does AtomicInteger become slow?* → Under heavy contention many CAS attempts fail and retry. `LongAdder` spreads updates across cells and is faster for counters written by many threads.

### jdk-dynamic-proxy-va-cglib
- *Why doesn't @Transactional work on a private method?* → The proxy can only intercept calls that come from outside through an overridable method. A private method is called directly inside the object.
- *Why does Spring Boot default to CGLIB?* → It works whether or not the bean has an interface, and injecting by the concrete class does not fail. The cost is that final classes and methods cannot be proxied.
- *How does a JDK dynamic proxy work?* → `Proxy.newProxyInstance` creates a class at runtime implementing the given interfaces; every call goes to an `InvocationHandler`, which runs the extra behavior and calls the real object with reflection.

### singleton-va-prototype-bean
- *You inject a prototype bean into a singleton. How many prototype instances do you get?* → Only one, created when the singleton was built. To get a new one each time, use `ObjectProvider<T>.getObject()` or `@Lookup`.
- *Why does Spring not destroy prototype beans?* → It does not keep a reference after handing them out, so it cannot know when they are no longer used. The caller must release their resources.

### so-sanh-chuyen-sau-java-va-spring-checked-va-unchecked-exception
- *A service throws a checked exception inside @Transactional and the data is still saved. Why?* → Checked exceptions do not trigger rollback by default. Add `rollbackFor = Exception.class` or throw an unchecked business exception.
- *Why did Spring choose this default?* → It follows the EJB convention: a checked exception is an expected business outcome the caller may handle, while a runtime exception signals an unexpected failure that should undo the work.

### index-trong-mysql-hoat-dong-the-nao
- *Why does every extra index slow down writes?* → Each insert, update of an indexed column or delete must also update every index tree, which means more page writes and more locks. Keep only indexes that real queries use.

### composite-index-va-quy-tac-leftmost-prefix
- *Why does a range condition stop the following columns from filtering?* → After a range on the second column the matching entries are no longer sorted by the third column, so the index can only scan the range; later columns are checked row by row (or with index condition pushdown).

### isolation-level-va-cac-hien-tuong-doc
- *Why do some teams switch MySQL to READ COMMITTED?* → It takes fewer gap locks, so fewer deadlocks and less waiting under heavy writes, and each statement sees the latest committed data. The price is non-repeatable reads inside a transaction.

### deadlock-trong-db-xu-ly-the-nao
- *Why does a missing index make deadlocks more likely?* → Without an index InnoDB has to scan and lock many more rows (and gaps) to find the target, so two transactions overlap on locks far more often.

### khi-nao-dung-mongodb-thay-mysql
- *Why is embedding fast in MongoDB and when does it hurt?* → One document holds the whole aggregate, so one read returns it without joins. It hurts when the embedded array grows without limit (the 16 MB document limit and costly rewrites) or the data is shared by many parents.

### cache-voi-redis
- *Why is TTL still needed if I delete the key on every write?* → A delete can fail or race with a read that writes back an old value. A TTL bounds how long stale data can survive, and also frees memory for data nobody reads.

### distributed-lock-bang-redis
- *Why is a Redis lock not enough for strict correctness?* → A GC pause or network delay can make the lock expire while the holder still thinks it owns it, so two workers act at once. Use a fencing token or a database constraint or version check as the final guard.

### rate-limiting
- *Why return 429 instead of just slowing the request?* → Holding requests open keeps threads and connections busy, which is the overload you are trying to avoid. A fast 429 with `Retry-After` frees resources and tells a good client exactly when to retry.

### service-discovery-va-load-balancing
- *Why is a health check not just "the process is running"?* → A process can be up but unable to serve, for example with a full connection pool or a dead database. Readiness should check what the instance needs to answer requests, so traffic goes only to instances that can really serve.

### thiet-ke-rest-api-tot
- *Why does it matter that GET is safe and PUT is idempotent?* → Browsers, proxies and clients may retry or prefetch based on these meanings. A GET that changes data or a non-idempotent PUT turns a harmless retry into a duplicate change.

### bao-mat-luong-du-lieu-secure-data-flow
- *Why validate input on the server even if the front end validates it?* → Anyone can call the API directly with any payload. Client-side checks are for user experience; the server is the only place that can enforce rules.

### goi-service-khac-bi-cham-hoac-chet-thi-sao
- *Why add jitter to retry backoff?* → If many clients fail at once and retry on the same schedule, their retries arrive together and hit the recovering service in waves. Random jitter spreads them out.

### tich-hop-voi-he-thong-co-san-enterprise-integration
- *Why put an adapter between my code and an external system?* → It keeps the external format, quirks and errors in one class. My domain depends on my own interface, so changing partner or API version means writing a new adapter, not touching business logic.
- *How do I make the integration reliable?* → Set timeouts, retry only idempotent calls, log every request and response with a correlation id, store what was sent, and run a periodic reconciliation to catch anything missed.
- *How do I test against an external system I do not control?* → Unit test the adapter's mapping with recorded responses, use a stub server such as WireMock for error and timeout cases, and keep a small contract test against the partner's sandbox.
- *What if the external system has no idempotency support?* → Keep my own record of each request with a unique reference, check it before resending, and reconcile by reference so a retry after a timeout does not create a duplicate.

### theo-doi-he-thong-va-xu-ly-su-co-production
- *Why mitigate before finding the root cause?* → Users are affected every minute the incident lasts. Rolling back, disabling a feature or scaling up stops the damage; the root cause can then be found calmly from logs and metrics.

### scale-mot-service-the-nao
- *Why must a service be stateless to scale out?* → With several instances behind a load balancer, the next request may land on any of them. State kept in one instance's memory, like a session, is missing on the others.

### optimistic-va-pessimistic-locking
- *Why is optimistic locking a poor fit for a hot row?* → When many transactions update the same row, most version checks fail and retry, wasting work. Waiting on a row lock, or one atomic `UPDATE … SET qty = qty - ? WHERE qty >= ?`, is cheaper.

### sqs-rabbitmq-va-kafka
- *Why can Kafka keep order only within a partition?* → Each partition is an append-only log read by one consumer in a group, so its order is preserved. Across partitions consumers run in parallel, so use the same key (such as the order id) to keep related events in one partition.

### giao-tiep-dong-bo-va-bat-dong-bo-giua-service
- *Service A saves to its database and then sends a message, but sending fails. What now?* → The data and the event are out of sync. The outbox pattern fixes it: save the event in an outbox table in the same transaction, and a separate job publishes it later.
- *Why can the caller not just wait for an async result?* → That turns it back into a synchronous call with extra parts. If the user needs feedback, return 202 Accepted with a status link, or notify later by push or webhook.
- *How does the consumer handle duplicates from the outbox job?* → The relay may publish an event twice after a crash. Each event carries a unique id, and the consumer records processed ids or makes the update idempotent.

### unit-test-va-integration-test
- *Why not test everything with an in-memory database like H2?* → H2 behaves differently from MySQL in locking, SQL syntax and isolation, so concurrency bugs can pass in tests and fail in production. Testcontainers runs a real MySQL.
- *Why have many unit tests and fewer integration tests?* → Unit tests are fast and point exactly at the broken logic, so they run on every change. Integration tests are slower and broader, so a smaller set covers wiring, queries and configuration.

### kafka
- *Why is ordering guaranteed only within a partition?* → Each partition is an append-only log read in order by one consumer of a group. Different partitions are processed in parallel, so give related events the same key to keep them in one partition.
- *What is a consumer group and how does it scale?* → Consumers in one group share the partitions, each partition read by exactly one of them, so adding consumers up to the partition count adds parallelism. Separate groups read the same topic independently.
- *Why commit the offset after processing?* → Committing first and then crashing loses the message (at-most-once). Committing after processing can redeliver it after a crash (at-least-once), which is safe if the consumer is idempotent.
- *Why is Kafka fast?* → It appends sequentially to disk, relies on the OS page cache, batches and compresses messages, and sends data from file to socket with zero-copy.

### saga-va-outbox
- *Why not use a distributed transaction (two-phase commit) instead of a saga?* → 2PC needs every service and database to support it, holds locks until all agree, and blocks if the coordinator fails. Sagas keep each service independent at the cost of eventual consistency.
- *Choreography or orchestration: how do I choose?* → Choreography (services react to events) suits a few steps with loose coupling. Orchestration (one coordinator calls each step) is easier to follow, monitor and change when the flow is long or has many branches.
- *What makes a good compensating action?* → It is a new business action that semantically undoes the step, such as cancel a reservation or refund a payment, not a database rollback. It must be idempotent and retryable.
- *How does the outbox relay publish events?* → A scheduled job or change data capture (for example Debezium reading the binlog) reads unsent outbox rows, publishes them and marks them sent. It can publish twice after a crash, so consumers stay idempotent.

### spring-transactional
- *Why must I not call an external API inside a long transaction?* → The transaction holds database locks and a connection while waiting on the network, and if it rolls back the external call cannot be undone. Call outside the transaction or use an outbox.
- *What does readOnly = true actually do?* → It hints that no writes happen: Hibernate skips dirty checking and flush, and some drivers route to a replica. It does not by itself forbid writes in every database.
- *Why do only RuntimeException and Error roll back by default?* → Spring treats checked exceptions as expected business outcomes the caller may handle. Use `rollbackFor` when a checked exception should undo the work.

### testing-chuan-bi-mot-cau-ngan-phong-khi-bi-hoi
- *What makes a test valuable?* → It fails only when behavior is really broken, runs fast, and says clearly what went wrong. Tests that mirror implementation details break on every refactor and get ignored.
- *Why use Testcontainers instead of mocks for the repository layer?* → Queries, constraints, locking and migrations only show their real behavior on the real database. A container gives that in a test without a shared environment.
- *How do I review AI-generated tests?* → Check that they assert meaningful behavior, cover edge and failure cases, do not just repeat the implementation, and actually fail when I break the code.

### distributed-lock-dung-gi-instance-giu-lock-bi-crash-thi-sao
- *Why is try-finally not enough to release a lock?* → If the process is killed or the machine dies, the finally block never runs. Only an expiry (lease) guarantees the lock is eventually freed.
- *What if the work takes longer than the lease?* → Another worker can take the lock while the first is still running. Renew the lease while working (a heartbeat or watchdog) and check a fencing token or version when writing.
- *Why use a unique constraint for the lock table?* → The database guarantees that only one insert for the same key succeeds, even when two instances try at the same instant, so mutual exclusion does not depend on application timing.

### idempotency-cho-sqs-message
- *Why do duplicate messages happen at all?* → The broker redelivers when a consumer does not delete or acknowledge in time, for example after a crash or a visibility timeout that expired during slow processing. At-least-once delivery means duplicates are normal.
- *Why insert the key in the same transaction as the business update?* → If they were separate, a crash between them would either process without recording the key (duplicate later) or record the key without processing (lost work). One transaction makes both happen or neither.
- *How long do I keep processed keys?* → At least longer than the broker's maximum redelivery window. Old keys can be purged on a schedule or kept with a TTL.

### transactional-goi-noi-bo-trong-cung-class
- *Why does changing the propagation not fix a self-call?* → The annotation is read only by the proxy. A self-call never reaches the proxy, so no propagation setting is ever applied.
- *How do I confirm a method really runs in a transaction?* → Log `TransactionSynchronizationManager.isActualTransactionActive()` inside it, or turn on transaction debug logging for `org.springframework.transaction`.
- *What are the ways to fix it?* → Move the method into another bean, use `TransactionTemplate` for programmatic control, or inject the bean's own proxy (self-injection), which works but hides the design problem.

### cau-hoi-ky-thuat-da-luyen-optimistic-va-pessimistic-locking
- *Why is a conditional UPDATE often the best answer for stock?* → `UPDATE stock SET qty = qty - :x WHERE sku_id = :id AND qty >= :x` checks and changes in one atomic statement. If zero rows are updated there was not enough stock, with no read-then-write race and no long lock.
- *What does the user see when optimistic retries run out?* → A clear business status such as "awaiting stock" or a 409 conflict with a reason, not a generic 500 error.
- *Which one causes deadlocks?* → Pessimistic locking, when transactions lock rows in different orders. Optimistic locking takes no locks while reading, so it cannot deadlock on those reads.

### sqs-va-kafka
- *Why does a standard SQS queue not guarantee order?* → It is spread over many servers for scale and availability, and may deliver messages out of order and occasionally twice. FIFO queues keep order per message group at lower throughput.
- *What is a visibility timeout in SQS?* → After a consumer receives a message it is hidden from others for that time. If the consumer does not delete it before the timeout, the message becomes visible again and is redelivered.
- *Why can Kafka replay and SQS cannot?* → Kafka keeps messages for a retention period and each group only moves its offset, so a group can rewind. SQS deletes a message once it is processed.

### thiet-ke-inventory-service-chong-ban-vuot
- *Why keep on-hand and reserved as separate numbers?* → Reserved stock is promised to orders not yet shipped. Available = on hand minus reserved, so a cancelled order just releases its reservation and shipping turns a reservation into a real deduction.
- *Why record every stock movement?* → The current number alone cannot explain how it got there. Movements give an audit trail and let me rebuild or reconcile stock when numbers drift.
- *What happens to reservations that are never paid?* → They get an expiry; a scheduled job releases expired reservations so stock does not stay locked by abandoned orders.

### khach-bam-dat-hang-hai-lan
- *Why does the client create the key and not the server?* → Only the client knows that two requests are the same attempt. A key generated by the server for each request would be different every time and could not detect the retry.
- *What if the same key comes with a different body?* → That is a client bug or misuse. Return a 409 or 422 error instead of silently returning the old order, so the mismatch is visible.
- *Why is disabling the button not enough?* → Network retries, double submits from slow pages, mobile reconnects or scripts can still send the request twice. Only the server can enforce uniqueness.

### ai-doc-du-lieu-mysql-an-toan-the-nao
- *Why give the AI APIs instead of direct database access?* → APIs expose only the data and filters intended, apply the user's permissions and are logged. Direct SQL access lets a confused or manipulated model read anything the database user can.
- *What is prompt injection and why does it matter here?* → Text in the data or the request can instruct the model to do something else, such as reveal other records. Safety must come from permissions enforced outside the model, not from instructions in the prompt.
- *How do I limit sensitive data sent to the model?* → Return only needed fields, mask personal data, keep the model on-premise or under a no-retention agreement, and log what was sent.

### microservices-mot-buoc-loi-thi-giu-du-lieu-nhat-quan-the-nao
- *Why not one database transaction across services?* → Each service owns its database, and a transaction cannot span them without two-phase commit, which couples services and blocks on failure.
- *What does reconciliation mean here?* → A periodic job compares the records of the services involved, finds steps that are stuck or mismatched, and fixes them automatically or flags them for a person.
- *How do I make each step safe to retry?* → Give each operation a unique id, make the receiving service idempotent on that id, and use conditional updates so repeating a step does not apply it twice.

### circular-dependency
- *Why is a circular dependency a design smell and not just a wiring problem?* → It means two classes each need the other's internals, so they cannot be understood, tested or changed alone. Usually one responsibility is split across both and belongs in a third class.

### mysql-va-mongodb
- *Why do MongoDB multi-document transactions cost more?* → MongoDB is built around single-document atomicity; a multi-document transaction adds coordination, locks and a time limit, especially across shards. If you need them everywhere, the data is probably relational.

### singleton-va-prototype-bean
- *When is prototype scope actually useful?* → For stateful, short-lived helpers such as a builder or a parser holding per-use state, or objects that are not thread-safe. Most services should stay singleton and stateless.

### so-sanh-chuyen-sau-java-va-spring-checked-va-unchecked-exception
- *How do I make a checked exception roll back without changing every method?* → Set `rollbackFor = Exception.class` on the transactional methods or a class-level annotation, or wrap the checked exception into an unchecked domain exception at the boundary.
