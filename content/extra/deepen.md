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
