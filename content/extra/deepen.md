### HashMap hoạt động thế nào?

- *Why is the table size always a power of two?* → The bucket index is `hash & (n - 1)`, which is a cheap bit mask that works only for powers of two. It also makes resizing simple: each entry either stays or moves by exactly the old capacity.
  VI: Vị trí bucket là `hash & (n - 1)`, một phép mask bit rẻ, chỉ đúng khi n là lũy thừa của 2. Nó cũng làm resize đơn giản: mỗi phần tử hoặc giữ nguyên chỗ, hoặc dời đúng một khoảng bằng dung lượng cũ.
- *What happens to the hash before it is used?* → `hashCode()` is spread with `h ^ (h >>> 16)` so the high bits affect the index. Otherwise keys that differ only in high bits would collide in a small table.
  VI: `hashCode()` được trộn bằng `h ^ (h >>> 16)` để các bit cao cũng ảnh hưởng tới vị trí. Nếu không, các key chỉ khác nhau ở bit cao sẽ đụng nhau trong bảng nhỏ.
- *When does a bucket become a tree and when does it go back?* → A bucket turns into a red-black tree when it has 8 or more entries and the table has at least 64 buckets. It goes back to a list at 6 or fewer after resizing or removal. This limits the worst case from O(n) to O(log n).
  VI: Bucket chuyển thành cây đỏ-đen khi có từ 8 phần tử trở lên và bảng có ít nhất 64 bucket. Nó quay lại danh sách khi còn 6 phần tử trở xuống sau resize hoặc xóa. Nhờ vậy trường hợp xấu nhất giảm từ O(n) xuống O(log n).
- *What breaks if a key is mutated after being put?* → Its hash changes, so `get` looks in another bucket and the entry becomes unreachable (a memory leak). Use immutable keys such as `String` or `Long`.
  VI: Hash của key đổi, nên `get` tìm ở bucket khác và phần tử không bao giờ lấy lại được (rò bộ nhớ). Hãy dùng key bất biến như `String` hay `Long`.

### synchronized, volatile, ReentrantLock và Atomic

- *What does reentrant mean?* → A thread that holds the lock can acquire it again without blocking itself. Both `synchronized` and `ReentrantLock` keep a hold count and release only when it returns to zero.
  VI: Thread đang giữ lock có thể lấy lại lock đó mà không tự chặn mình. Cả `synchronized` và `ReentrantLock` đều đếm số lần giữ và chỉ nhả khi đếm về 0.
- *When do I choose `ReentrantLock` over `synchronized`?* → When I need `tryLock` with a timeout, interruptible waiting, fairness, or several conditions. Otherwise `synchronized` is simpler and cannot be forgotten to unlock.
  VI: Khi cần `tryLock` có timeout, chờ có thể ngắt, chế độ công bằng hoặc nhiều condition. Còn lại thì `synchronized` đơn giản hơn và không thể quên unlock.
- *How does `AtomicInteger` work without a lock?* → It uses compare-and-swap (CAS): the CPU writes a new value only if the current value is still the expected one, and the code retries if not. It is fast under low contention.
  VI: Nó dùng compare-and-swap (CAS): CPU chỉ ghi giá trị mới nếu giá trị hiện tại vẫn đúng như mong đợi, sai thì code thử lại. Rất nhanh khi ít tranh chấp.
- *What is the ABA problem?* → A value changes from A to B and back to A, so CAS thinks nothing happened. `AtomicStampedReference` adds a version number to detect it.
  VI: Giá trị đổi từ A sang B rồi quay lại A, nên CAS tưởng không có gì xảy ra. `AtomicStampedReference` thêm số version để phát hiện.
- *When is `LongAdder` better than `AtomicLong`?* → Under heavy write contention, because it spreads updates over several cells and sums them on read. Reads are a bit slower and not a single atomic snapshot.
  VI: Khi nhiều thread cùng ghi, vì nó rải cập nhật ra nhiều ô và cộng lại khi đọc. Đổi lại, đọc chậm hơn một chút và không phải một snapshot nguyên tử.

### Thread pool và ExecutorService

- *What is the order in which a `ThreadPoolExecutor` uses its resources?* → First it starts threads up to `corePoolSize`, then it fills the queue, and only when the queue is full does it add threads up to `maximumPoolSize`. Past that it applies the rejection policy.
  VI: Đầu tiên nó tạo thread tới `corePoolSize`, sau đó đổ việc vào queue, và chỉ khi queue đầy mới thêm thread tới `maximumPoolSize`. Quá nữa thì áp dụng chính sách từ chối.
- *Why avoid `Executors.newFixedThreadPool` in production?* → It uses an unbounded queue, so under load tasks pile up and memory grows until `OutOfMemoryError`. Create a `ThreadPoolExecutor` with a bounded queue and an explicit rejection policy.
  VI: Nó dùng queue không giới hạn, nên khi tải cao việc dồn lại và bộ nhớ tăng tới `OutOfMemoryError`. Hãy tự tạo `ThreadPoolExecutor` với queue có giới hạn và chính sách từ chối rõ ràng.
- *How do I size a pool?* → For CPU-bound work about the number of cores. For I/O-bound work more, roughly `cores * (1 + wait time / compute time)`, then measure. Separate pools per kind of work so a slow dependency cannot starve the rest.
  VI: Việc nặng CPU thì khoảng bằng số core. Việc chờ I/O thì nhiều hơn, khoảng `cores * (1 + thời gian chờ / thời gian tính)`, rồi đo lại. Tách pool theo loại việc để một phụ thuộc chậm không làm đói phần còn lại.
- *What happens to an exception thrown inside a task?* → With `submit` it is stored in the `Future` and thrown only on `get()`, so it can be silently lost. With `execute` it reaches the thread's uncaught exception handler.
  VI: Với `submit`, exception được giữ trong `Future` và chỉ ném ra khi gọi `get()`, nên dễ bị mất im lặng. Với `execute`, nó tới uncaught exception handler của thread.
- *What do virtual threads change?* → They are cheap threads managed by the JVM, so blocking I/O no longer needs a big pool: one virtual thread per task is fine. They do not help CPU-bound work, and pinning inside `synchronized` blocks can reduce the benefit.
  VI: Đó là thread rẻ do JVM quản lý, nên I/O blocking không còn cần pool lớn: mỗi việc một virtual thread là được. Chúng không giúp việc nặng CPU, và bị pin trong khối `synchronized` có thể làm giảm lợi ích.

### CompletableFuture

- *`thenApply` vs `thenCompose`?* → `thenApply` maps a result with a function returning a plain value. `thenCompose` is for a function that itself returns a `CompletableFuture`, and it flattens it (like `flatMap`).
  VI: `thenApply` biến đổi kết quả bằng hàm trả về giá trị thường. `thenCompose` dành cho hàm tự trả về một `CompletableFuture`, và làm phẳng nó (giống `flatMap`).
- *Which thread runs my callbacks when I do not pass an executor?* → The common `ForkJoinPool`, or the thread that completes the future for non-async variants. Blocking calls there can starve it, so pass a dedicated executor for I/O.
  VI: `ForkJoinPool` chung, hoặc thread hoàn thành future với các biến thể không async. Gọi blocking ở đó có thể làm nó cạn thread, nên hãy truyền executor riêng cho I/O.
- *How do I handle errors?* → `exceptionally` recovers with a fallback value, `handle` sees both result and error, and `whenComplete` observes without changing the outcome. Without one of them the error is hidden until `join`.
  VI: `exceptionally` phục hồi bằng giá trị dự phòng, `handle` thấy cả kết quả lẫn lỗi, `whenComplete` chỉ quan sát mà không đổi kết quả. Thiếu cả ba thì lỗi bị giấu tới lúc `join`.
- *How do I run calls in parallel and wait for all?* → Start each as a `CompletableFuture`, then `CompletableFuture.allOf(...).join()` and read each result. Add `orTimeout` or `completeOnTimeout` so one slow call cannot block forever.
  VI: Khởi chạy mỗi lời gọi thành một `CompletableFuture`, rồi `CompletableFuture.allOf(...).join()` và đọc từng kết quả. Thêm `orTimeout` hoặc `completeOnTimeout` để một lời gọi chậm không chặn mãi.

### Bộ nhớ JVM và GC

- *How does the GC decide an object is garbage?* → By reachability from GC roots (thread stacks, static fields, JNI references). An object that cannot be reached is collectable even if it points to others, so cycles are not a problem.
  VI: Dựa vào việc có đi tới được từ GC root hay không (stack của thread, field static, tham chiếu JNI). Object không tới được thì thu hồi được dù nó trỏ tới object khác, nên vòng tham chiếu không phải vấn đề.
- *Why are there young and old generations?* → Most objects die young, so collecting a small young area often is cheap. Survivors are promoted to the old generation, which is collected less often.
  VI: Phần lớn object chết sớm, nên dọn thường xuyên một vùng young nhỏ thì rẻ. Object sống sót được đẩy lên old generation, vùng này ít khi dọn hơn.
- *What is the difference between a minor GC, a major GC and a full GC?* → A minor GC cleans the young generation. A major GC cleans the old generation. A full GC cleans the whole heap including Metaspace and usually pauses the application longest.
  VI: Minor GC dọn young generation. Major GC dọn old generation. Full GC dọn cả heap lẫn Metaspace và thường dừng ứng dụng lâu nhất.
- *What would you check first for a slow application with high GC time?* → GC logs for pause time and frequency, then a heap histogram or heap dump to find what grows. Often the cause is a leak (a static map or cache with no limit), not the wrong collector.
  VI: GC log để xem thời gian và tần suất dừng, rồi heap histogram hoặc heap dump để tìm thứ đang phình ra. Nguyên nhân thường là rò bộ nhớ (map static hay cache không giới hạn), không phải chọn sai collector.
- *G1 vs ZGC?* → G1 balances throughput and pause time and is the default. ZGC targets very short pauses (milliseconds) on large heaps with more CPU overhead.
  VI: G1 cân bằng throughput và thời gian dừng, và là mặc định. ZGC nhắm thời gian dừng rất ngắn (vài mili giây) trên heap lớn, đổi lại tốn CPU hơn.
- *What is the difference between heap and Metaspace?* → Heap holds objects. Metaspace holds class metadata in native memory and grows until a limit. A leak there usually comes from class loaders that are never released.
  VI: Heap chứa object. Metaspace chứa metadata của class trong bộ nhớ native và tăng tới giới hạn. Rò ở đó thường do class loader không bao giờ được giải phóng.

### Checked và unchecked exception

- *Why does Spring roll back only on unchecked exceptions by default?* → `@Transactional` rolls back on `RuntimeException` and `Error`. A checked exception commits unless I set `rollbackFor`, so I list it explicitly when the business rule requires a rollback.
  VI: `@Transactional` rollback với `RuntimeException` và `Error`. Checked exception vẫn commit trừ khi đặt `rollbackFor`, nên em khai báo rõ khi quy tắc nghiệp vụ cần rollback.
- *Should I catch `Exception` or `Throwable`?* → Rarely. Catch the narrowest type I can handle. Catching `Throwable` also catches `OutOfMemoryError`, which I cannot recover from.
  VI: Hiếm khi. Bắt kiểu hẹp nhất mình xử lý được. Bắt `Throwable` sẽ bắt cả `OutOfMemoryError`, thứ không phục hồi được.
- *What does try-with-resources do with exceptions?* → It closes resources in reverse order. If the body and `close()` both throw, the body exception is kept and the other is added as a suppressed exception, readable with `getSuppressed()`.
  VI: Nó đóng resource theo thứ tự ngược. Nếu cả thân lệnh và `close()` đều ném lỗi, lỗi của thân lệnh được giữ, lỗi kia được thêm vào dạng suppressed, đọc bằng `getSuppressed()`.
- *What is a good way to wrap exceptions across layers?* → Convert a low-level exception into a domain one and keep the original as the cause. Do not log and rethrow at every layer, because the same error shows up many times.
  VI: Chuyển exception tầng thấp thành exception nghiệp vụ và giữ exception gốc làm cause. Đừng log rồi ném lại ở mọi tầng, vì cùng một lỗi sẽ xuất hiện nhiều lần.

### Tính năng Java 8 đến 21 hay dùng

- *Why must variables used in a lambda be effectively final?* → The lambda copies the value, so a later change would not be seen. The compiler forbids it to avoid confusing bugs and thread problems.
  VI: Lambda chép giá trị, nên thay đổi sau đó sẽ không được thấy. Compiler cấm để tránh bug khó hiểu và lỗi đa luồng.
- *Is a parallel stream always faster?* → No. It uses the common `ForkJoinPool`, has overhead splitting and merging, and a blocking task can starve other parallel work. It helps only for large CPU-bound data with no shared state.
  VI: Không. Nó dùng `ForkJoinPool` chung, tốn chi phí chia và gộp, và một việc blocking có thể làm đói các việc song song khác. Nó chỉ giúp với dữ liệu lớn, nặng CPU và không có trạng thái dùng chung.
- *Why use `Optional` as a return type but not as a field or parameter?* → It makes the "may be empty" case explicit for the caller. As a field or parameter it adds wrapping, is not serializable and is clumsy to call.
  VI: Nó làm rõ trường hợp "có thể rỗng" cho bên gọi. Làm field hay tham số thì thêm lớp bọc, không serializable và gọi vụng về.
- *What is a record and what does it not give me?* → A compact immutable data class with constructor, accessors, `equals`, `hashCode` and `toString`. It cannot extend a class or have mutable fields, so it does not replace JPA entities that need setters or a no-arg constructor.
  VI: Là class dữ liệu bất biến gọn, có sẵn constructor, accessor, `equals`, `hashCode` và `toString`. Nó không kế thừa class khác và không có field thay đổi được, nên không thay được JPA entity cần setter hay constructor rỗng.
- *What does a sealed interface give me?* → It lists the allowed implementations, so a `switch` over them can be checked as exhaustive by the compiler. It is good for modelling a closed set of cases such as a payment result.
  VI: Nó liệt kê các class được phép cài đặt, nên compiler kiểm tra được `switch` đã đủ mọi trường hợp. Hợp để mô hình hóa một tập trường hợp đóng, như kết quả thanh toán.

### IoC và Dependency Injection

- *Constructor vs field vs setter injection?* → Constructor injection makes dependencies required and fields `final`, so the object is always valid and easy to test without Spring. Field injection hides dependencies and needs reflection. Setter injection is for optional dependencies.
  VI: Constructor injection làm phụ thuộc bắt buộc và field `final`, nên object luôn hợp lệ và dễ test không cần Spring. Field injection giấu phụ thuộc và cần reflection. Setter injection dành cho phụ thuộc tùy chọn.
- *What does the container do when there are two beans of the same type?* → It fails with `NoUniqueBeanDefinitionException` unless I mark one `@Primary`, use `@Qualifier`, or match by the parameter name.
  VI: Nó báo lỗi `NoUniqueBeanDefinitionException`, trừ khi em đánh dấu một bean `@Primary`, dùng `@Qualifier`, hoặc khớp theo tên tham số.
- *How is DI different from the service locator pattern?* → With DI the container pushes dependencies in and the class does not know about the container. With a locator the class asks for them, which couples it to the locator and hides what it needs.
  VI: Với DI, container đẩy phụ thuộc vào và class không biết gì về container. Với locator, class tự đi xin, nên bị gắn với locator và giấu mất mình cần gì.
- *How do I inject a prototype bean into a singleton?* → Injecting it directly gives one instance for the whole life of the singleton. Use `ObjectProvider<T>`, a lookup method, or a scoped proxy to get a new instance on each use.
  VI: Inject trực tiếp thì chỉ có một instance suốt đời singleton. Dùng `ObjectProvider<T>`, lookup method hoặc scoped proxy để có instance mới mỗi lần dùng.

### Bean scope, và singleton có thread-safe không?

- *If singleton beans are shared, how do I keep them safe?* → Keep them stateless: no mutable fields, only immutable dependencies. Put per-request state in method variables or a request-scoped bean.
  VI: Giữ chúng không trạng thái: không có field thay đổi được, chỉ có phụ thuộc bất biến. Trạng thái theo request đặt trong biến của method hoặc bean request-scope.
- *What is the difference between a Spring singleton and the singleton pattern?* → A Spring singleton is one instance per container (per bean definition), not one per JVM or class loader. Two contexts can each have their own.
  VI: Singleton của Spring là một instance cho mỗi container (mỗi bean definition), không phải một cho mỗi JVM hay class loader. Hai context có thể mỗi bên một instance.
- *How does a request-scoped bean work inside a singleton?* → Spring injects a proxy that looks up the real bean for the current request on each call. Without the proxy the singleton would be created before any request exists.
  VI: Spring inject một proxy, mỗi lần gọi nó tìm bean thật của request hiện tại. Không có proxy thì singleton sẽ được tạo trước khi có request nào.

### Bean lifecycle

- *Where do `@PostConstruct`, `InitializingBean` and a custom init method run relative to each other?* → In that order, after dependencies are injected and after `BeanPostProcessor.postProcessBeforeInitialization`. The proxy for AOP is usually created in `postProcessAfterInitialization`.
  VI: Đúng theo thứ tự đó, sau khi phụ thuộc được inject và sau `BeanPostProcessor.postProcessBeforeInitialization`. Proxy cho AOP thường được tạo ở `postProcessAfterInitialization`.
- *Why must I not call a transactional method of the same bean inside `@PostConstruct`?* → The proxy is not created yet at that point, so the annotation has no effect. Use an event such as `ApplicationReadyEvent` instead.
  VI: Lúc đó proxy chưa được tạo, nên annotation không có tác dụng. Hãy dùng event như `ApplicationReadyEvent`.
- *Are prototype beans destroyed by the container?* → No. Spring creates and wires them, then hands them over and does not call destroy callbacks, so the caller must release resources.
  VI: Không. Spring tạo và nối chúng, giao đi rồi không gọi callback hủy, nên bên gọi phải tự giải phóng resource.

### Auto-configuration hoạt động thế nào?

- *How does Spring Boot know which auto-configuration classes to load?* → From `META-INF/spring/org.springframework.boot.autoconfigure.AutoConfiguration.imports` in each starter. `@EnableAutoConfiguration` imports them.
  VI: Từ file `META-INF/spring/org.springframework.boot.autoconfigure.AutoConfiguration.imports` trong mỗi starter. `@EnableAutoConfiguration` import các class đó.
- *What makes an auto-configuration back off when I define my own bean?* → `@ConditionalOnMissingBean`. Others use `@ConditionalOnClass` (a library is on the classpath) and `@ConditionalOnProperty`.
  VI: `@ConditionalOnMissingBean`. Các điều kiện khác là `@ConditionalOnClass` (có thư viện trên classpath) và `@ConditionalOnProperty`.
- *How do I find out why a bean was or was not configured?* → Start with `--debug` or set `debug=true` to print the conditions report, or inspect the `/actuator/conditions` endpoint.
  VI: Chạy với `--debug` hoặc đặt `debug=true` để in báo cáo điều kiện, hoặc xem endpoint `/actuator/conditions`.
- *How do I exclude one auto-configuration?* → `@SpringBootApplication(exclude = X.class)` or the property `spring.autoconfigure.exclude`.
  VI: `@SpringBootApplication(exclude = X.class)` hoặc property `spring.autoconfigure.exclude`.

### @Transactional: propagation và isolation

- *Where does the transaction proxy start and commit?* → The proxy begins a transaction before the method, runs it, then commits if there was no rollback-only mark. The connection is bound to the thread, so work in another thread is outside the transaction.
  VI: Proxy mở transaction trước method, chạy method, rồi commit nếu không có dấu rollback-only. Connection gắn với thread, nên việc chạy ở thread khác nằm ngoài transaction.
- *Why can a `private` or `final` method not be transactional?* → The proxy overrides public methods of a subclass or interface. A private or final method cannot be overridden, so the call goes straight to the target with no transaction.
  VI: Proxy override method public của class con hoặc interface. Method private hay final không override được, nên lời gọi đi thẳng vào object gốc, không có transaction.
- *What is a rollback-only mark?* → If an inner `REQUIRED` method throws a runtime exception, the shared transaction is marked rollback-only even if the outer code catches it. The outer commit then fails with `UnexpectedRollbackException`.
  VI: Nếu method `REQUIRED` bên trong ném runtime exception, transaction dùng chung bị đánh dấu rollback-only dù code ngoài có bắt. Lúc commit bên ngoài sẽ ném `UnexpectedRollbackException`.
- *Why is a long transaction a problem?* → It holds a database connection and locks, so the pool can run out and other requests wait. Do slow work (HTTP calls, file I/O) outside the transaction.
  VI: Nó giữ connection và lock của DB, nên pool có thể cạn và request khác phải chờ. Việc chậm (gọi HTTP, đọc ghi file) hãy làm ngoài transaction.

### AOP và proxy

- *Which cannot be advised: a call inside the same class, a `final` class, a private method?* → All three. Spring AOP works through proxies, so only calls that enter through the proxy are intercepted.
  VI: Cả ba. Spring AOP chạy qua proxy, nên chỉ lời gọi đi qua proxy mới bị chặn.
- *JDK proxy vs CGLIB: how does Spring choose?* → JDK proxies need an interface. CGLIB subclasses the class. Spring Boot uses CGLIB by default (`spring.aop.proxy-target-class=true`) so injection by class type works.
  VI: JDK proxy cần interface. CGLIB tạo class con. Spring Boot mặc định dùng CGLIB (`spring.aop.proxy-target-class=true`) để inject theo kiểu class vẫn chạy.
- *How can I make a self-call go through the proxy?* → Move the method to another bean, inject the bean itself (lazily), or use `AopContext.currentProxy()` with `exposeProxy`. Moving it is the cleanest.
  VI: Chuyển method sang bean khác, tự inject chính bean đó (lazy), hoặc dùng `AopContext.currentProxy()` với `exposeProxy`. Chuyển sang bean khác là sạch nhất.
- *In what order do several aspects run?* → By `@Order` (lower is outer). Around advice wraps the call, so the outermost aspect runs first on the way in and last on the way out.
  VI: Theo `@Order` (số nhỏ ở ngoài). Around advice bọc lời gọi, nên aspect ngoài cùng chạy đầu tiên lúc vào và cuối cùng lúc ra.

### N+1 query trong JPA/Hibernate

- *Why does `EAGER` not solve N+1?* → `EAGER` only says to load the association, and for a JPQL query Hibernate still runs one extra select per row. It also loads data I may not need. Use `LAZY` plus a targeted fetch.
  VI: `EAGER` chỉ nói là phải tải quan hệ, còn với query JPQL thì Hibernate vẫn chạy thêm một select cho mỗi dòng. Nó còn tải cả dữ liệu không cần. Hãy dùng `LAZY` kèm fetch có chủ đích.
- *Fetch join vs `@EntityGraph` vs batch size?* → A fetch join loads parent and children in one query for that use case. `@EntityGraph` does the same without writing JPQL. `@BatchSize` turns N queries into N/size by loading ids in groups.
  VI: Fetch join tải cha và con trong một query cho đúng tình huống đó. `@EntityGraph` làm tương tự mà không cần viết JPQL. `@BatchSize` biến N query thành N/size bằng cách tải id theo nhóm.
- *What is the problem with a fetch join and pagination?* → Joining a collection multiplies parent rows, so Hibernate paginates in memory (warning HHH000104) and can load everything. Page the parent ids first, then fetch their children.
  VI: Join một collection làm nhân số dòng cha, nên Hibernate phân trang trong bộ nhớ (cảnh báo HHH000104) và có thể tải hết. Hãy phân trang id của cha trước, rồi mới tải con.
- *What causes `LazyInitializationException`?* → Touching a lazy association after the session is closed, usually in the controller or serializer. Fetch what the response needs inside the transaction, or return a DTO.
  VI: Truy cập quan hệ lazy sau khi session đã đóng, thường ở controller hoặc lúc serialize. Hãy tải những gì response cần ngay trong transaction, hoặc trả về DTO.

### Circular dependency

- *Why does constructor injection fail on a cycle while setter injection may not?* → With constructors neither bean can be created before the other. With setters Spring can create a half-built bean and inject it, but Boot disables this by default (`allow-circular-references=false`).
  VI: Với constructor, không bean nào tạo được trước bean kia. Với setter, Spring có thể tạo một bean dở dang rồi inject, nhưng Boot mặc định đã tắt cách này (`allow-circular-references=false`).
- *What is the right fix?* → Treat the cycle as a design signal: extract the shared logic into a third bean, or publish an event instead of a direct call. `@Lazy` hides it and is a last resort.
  VI: Coi vòng phụ thuộc là dấu hiệu thiết kế: tách phần logic chung ra bean thứ ba, hoặc phát event thay cho gọi trực tiếp. `@Lazy` chỉ che đi và là lựa chọn cuối cùng.

### Index trong MySQL hoạt động thế nào?

- *Why is a B+ tree used instead of a hash index?* → It supports range queries, ordering and prefix matches, and keeps data sorted on disk with a small tree height. A hash index only supports equality.
  VI: Nó hỗ trợ truy vấn khoảng, sắp xếp và khớp tiền tố, và giữ dữ liệu có thứ tự trên đĩa với chiều cao cây nhỏ. Hash index chỉ hỗ trợ so sánh bằng.
- *Clustered vs secondary index in InnoDB?* → The clustered index is the table itself, ordered by primary key. A secondary index stores the key plus the primary key, so a lookup may need a second jump to the table (back to table).
  VI: Clustered index chính là bảng, xếp theo khóa chính. Secondary index lưu key cộng khóa chính, nên tra cứu có thể phải nhảy thêm một bước về bảng.
- *What is a covering index?* → An index that contains every column the query needs, so MySQL answers from the index without touching the table. `EXPLAIN` shows `Using index`.
  VI: Là index chứa mọi cột mà query cần, nên MySQL trả lời từ index mà không chạm vào bảng. `EXPLAIN` hiện `Using index`.
- *Why is a random UUID a poor primary key?* → Inserts land at random places in the clustered index, which causes page splits and a bigger index. An ordered id (auto increment, UUIDv7, snowflake) appends at the end.
  VI: Insert rơi vào vị trí ngẫu nhiên trong clustered index, gây tách trang và index to hơn. Id có thứ tự (auto increment, UUIDv7, snowflake) thì luôn ghi nối vào cuối.
- *When can MySQL ignore an index even if it exists?* → When a function or cast is applied to the column, with a leading wildcard `LIKE '%x'`, a type mismatch, or when the optimizer thinks the filter matches a large share of the table.
  VI: Khi cột bị bọc trong hàm hay ép kiểu, khi `LIKE '%x'` có wildcard ở đầu, khi sai kiểu dữ liệu, hoặc khi optimizer cho rằng điều kiện khớp một phần lớn bảng.
- *How do I read `EXPLAIN`?* → Check `type` (`ALL` is a full scan, `ref` or `range` are good), `key` (index used), `rows` (estimated scanned rows) and `Extra` (`Using filesort`, `Using temporary` are warnings).
  VI: Xem `type` (`ALL` là quét cả bảng, `ref` hay `range` là tốt), `key` (index được dùng), `rows` (số dòng ước tính phải quét) và `Extra` (`Using filesort`, `Using temporary` là dấu hiệu cảnh báo).

### Isolation level và các hiện tượng đọc

- *What do dirty read, non-repeatable read and phantom read mean?* → Dirty read: seeing uncommitted data. Non-repeatable read: the same row read twice gives different values. Phantom: the same range query returns different rows because another transaction inserted or deleted.
  VI: Dirty read: thấy dữ liệu chưa commit. Non-repeatable read: đọc cùng một dòng hai lần ra giá trị khác nhau. Phantom: cùng một truy vấn khoảng trả về tập dòng khác vì transaction khác đã thêm hoặc xóa.
- *How does MySQL InnoDB stop phantoms at `REPEATABLE READ`?* → Plain reads use a snapshot (MVCC), and locking reads use next-key locks (record lock plus gap lock). So it prevents most phantoms, unlike the SQL standard says.
  VI: Đọc thường dùng snapshot (MVCC), đọc có khóa dùng next-key lock (record lock cộng gap lock). Nên nó chặn được phần lớn phantom, khác với chuẩn SQL mô tả.
- *What is MVCC?* → Multi-version concurrency control: each row keeps old versions in undo logs, and a transaction reads the version that was committed when its snapshot was taken, so readers do not block writers.
  VI: Multi-version concurrency control: mỗi dòng giữ các phiên bản cũ trong undo log, và transaction đọc phiên bản đã commit lúc snapshot được tạo, nên người đọc không chặn người ghi.
- *Why is `SERIALIZABLE` rarely used?* → It turns reads into locks, so throughput drops and deadlocks rise. I use row locks (`SELECT ... FOR UPDATE`) or optimistic versioning on the specific rows that need it.
  VI: Nó biến lần đọc thành khóa, nên throughput giảm và deadlock tăng. Em dùng khóa dòng (`SELECT ... FOR UPDATE`) hoặc version optimistic cho đúng những dòng cần.

### Deadlock trong DB xử lý thế nào?

- *How does the database resolve a deadlock?* → InnoDB detects the cycle and rolls back the transaction with the smaller cost, which gets error 1213. The application should retry it.
  VI: InnoDB phát hiện vòng chờ và rollback transaction có chi phí nhỏ hơn, transaction đó nhận lỗi 1213. Ứng dụng nên retry nó.
- *How do I reduce deadlocks?* → Always lock rows in the same order, keep transactions short, update by primary key or an indexed column, and avoid asking for locks after slow external calls.
  VI: Luôn khóa các dòng theo cùng một thứ tự, giữ transaction ngắn, update theo khóa chính hoặc cột có index, và tránh xin khóa sau các lời gọi ra ngoài chậm.
- *How do I find the cause?* → `SHOW ENGINE INNODB STATUS` shows the latest deadlock with both statements and the locks held. Enable `innodb_print_all_deadlocks` to log all of them.
  VI: `SHOW ENGINE INNODB STATUS` hiện deadlock gần nhất với cả hai câu lệnh và các khóa đang giữ. Bật `innodb_print_all_deadlocks` để log tất cả.

### Phân trang bảng lớn

- *Why is `OFFSET 1000000` slow?* → The database must read and discard a million rows before returning the page, so cost grows with the page number.
  VI: DB phải đọc và bỏ đi một triệu dòng rồi mới trả trang, nên chi phí tăng theo số trang.
- *What is keyset (seek) pagination?* → Use the last seen key: `WHERE id > :last ORDER BY id LIMIT 20`. It uses the index and costs the same on every page, but cannot jump to page N.
  VI: Dùng key cuối cùng đã thấy: `WHERE id > :last ORDER BY id LIMIT 20`. Nó dùng index và tốn như nhau ở mọi trang, nhưng không nhảy thẳng tới trang N được.
- *How do I paginate on a non-unique sort column?* → Sort by the column plus a unique tie-breaker (`ORDER BY created_at, id`) and filter with a row comparison `(created_at, id) > (?, ?)`. Otherwise rows can repeat or be skipped.
  VI: Sắp xếp theo cột đó cộng một cột duy nhất để phân định (`ORDER BY created_at, id`) và lọc bằng so sánh bộ `(created_at, id) > (?, ?)`. Nếu không, dòng có thể bị lặp hoặc bị bỏ sót.

### Cache với Redis

- *Cache penetration, breakdown and avalanche: what are they and how do I prevent each?* → Penetration: requests for keys that do not exist always hit the DB; cache null results briefly or use a Bloom filter. Breakdown: one hot key expires and many requests hit the DB; use a lock or refresh ahead. Avalanche: many keys expire together; add random jitter to the TTL.
  VI: Penetration: request cho key không tồn tại luôn đánh xuống DB; cache tạm kết quả rỗng hoặc dùng Bloom filter. Breakdown: một key nóng hết hạn và nhiều request cùng đánh xuống DB; dùng lock hoặc làm mới trước. Avalanche: nhiều key hết hạn cùng lúc; cộng thêm độ lệch ngẫu nhiên vào TTL.
- *How do I keep the cache and DB consistent?* → Cache-aside: read from cache, on miss read the DB and fill the cache; on write update the DB first and then delete the cache key. Accept a short window of stale data and set a TTL as a safety net.
  VI: Cache-aside: đọc cache, miss thì đọc DB rồi điền cache; khi ghi thì cập nhật DB trước rồi xóa key cache. Chấp nhận một khoảng ngắn dữ liệu cũ và đặt TTL làm lưới an toàn.
- *Why delete the key on write instead of updating it?* → Two concurrent writers can set the cache in the wrong order and leave a stale value. Deleting is simpler and the next read refills it.
  VI: Hai bên ghi đồng thời có thể set cache sai thứ tự và để lại giá trị cũ. Xóa thì đơn giản hơn, lần đọc sau sẽ điền lại.
- *How does Redis persist data?* → RDB takes periodic snapshots (fast restart, may lose recent writes). AOF logs every write (less loss, larger file). Many setups use both. As a cache I may use neither.
  VI: RDB chụp snapshot định kỳ (khởi động lại nhanh, có thể mất các lần ghi gần nhất). AOF ghi log mọi lần ghi (mất ít hơn, file lớn hơn). Nhiều hệ thống dùng cả hai. Làm cache thì có thể không cần cái nào.
- *Why is Redis fast with one thread?* → Data is in memory, the I/O is multiplexed with an event loop, and there are no lock costs. A single slow command such as `KEYS *` blocks everyone, so I use `SCAN`.
  VI: Dữ liệu nằm trong bộ nhớ, I/O được ghép kênh bằng event loop, và không tốn chi phí khóa. Một lệnh chậm như `KEYS *` sẽ chặn tất cả, nên em dùng `SCAN`.

### Distributed lock bằng Redis

- *Why must I set an expiry on the lock?* → If the holder crashes, an expiry stops the lock from being held forever. The expiry must be longer than the work, or be extended by a watchdog.
  VI: Nếu bên giữ lock bị crash, thời hạn giúp lock không bị giữ mãi. Thời hạn phải dài hơn thời gian làm việc, hoặc được watchdog gia hạn.
- *How do I avoid releasing someone else's lock?* → Store a unique value (token) when acquiring (`SET key token NX PX ttl`) and release with a Lua script that deletes only if the value still matches.
  VI: Lưu một giá trị duy nhất (token) khi lấy lock (`SET key token NX PX ttl`) và nhả bằng Lua script chỉ xóa khi giá trị vẫn khớp.
- *Is a Redis lock safe for correctness?* → Not alone. A paused process can outlive its lock and write after another holder took over. Use a fencing token checked by the resource, or database constraints and versioning for what must be exact. A Redis lock is good for efficiency.
  VI: Một mình thì không. Process bị tạm dừng có thể sống lâu hơn lock của nó và ghi sau khi bên khác đã lấy lock. Hãy dùng fencing token do resource kiểm tra, hoặc constraint và version trong DB cho những gì phải chính xác. Redis lock tốt cho hiệu năng.
- *When would I use a database lock instead?* → When the data is already in that database: `SELECT ... FOR UPDATE` or optimistic versioning is safer and needs no extra system.
  VI: Khi dữ liệu đã nằm sẵn trong DB đó: `SELECT ... FOR UPDATE` hoặc version optimistic an toàn hơn và không cần thêm hệ thống.

### Gọi service khác bị chậm hoặc chết thì sao?

- *Why is a timeout the first thing to set?* → Without it a slow dependency holds threads and connections until the caller runs out of them, and the failure spreads (cascading failure). Set connect and read timeouts on every remote call.
  VI: Không có timeout, một phụ thuộc chậm sẽ giữ thread và connection tới khi bên gọi cạn sạch, và lỗi lan ra (cascading failure). Đặt connect timeout và read timeout cho mọi lời gọi từ xa.
- *When is a retry harmful?* → When the operation is not idempotent, or when many callers retry at once and overload a service that is already struggling. Use limited retries, exponential backoff with jitter, and an idempotency key.
  VI: Khi thao tác không idempotent, hoặc khi nhiều bên cùng retry một lúc làm quá tải service vốn đang yếu. Hãy giới hạn số lần retry, dùng exponential backoff có jitter, và idempotency key.
- *How does a circuit breaker work?* → It counts failures; past a threshold it opens and fails fast without calling. After a wait it goes half-open, lets a few calls through, and closes again if they succeed.
  VI: Nó đếm lỗi; vượt ngưỡng thì mở mạch và báo lỗi ngay mà không gọi. Sau một lúc nó chuyển sang half-open, cho vài lời gọi đi qua, và đóng lại nếu thành công.
- *What is a bulkhead?* → Separate thread or connection pools per dependency, so one slow service cannot use all the capacity.
  VI: Tách thread pool hoặc connection pool cho từng phụ thuộc, để một service chậm không chiếm hết tài nguyên.
- *What fallback is acceptable?* → One that is honest and safe: cached data, a default, or a queued retry. Never fake success for something like a payment.
  VI: Phương án trung thực và an toàn: dữ liệu cache, giá trị mặc định, hoặc đưa vào hàng đợi để retry. Không bao giờ giả thành công cho thứ như thanh toán.

### SQS, RabbitMQ và Kafka

- *At-most-once, at-least-once and exactly-once: what do brokers really give?* → Most give at-least-once, so consumers must be idempotent. Exactly-once is limited to specific setups (such as Kafka transactions inside Kafka) and does not cover side effects like sending an email.
  VI: Phần lớn cho at-least-once, nên consumer phải idempotent. Exactly-once chỉ có ở vài cấu hình riêng (như Kafka transaction bên trong Kafka) và không bao gồm tác dụng phụ như gửi email.
- *How does ordering work in Kafka?* → Only inside a partition. Messages with the same key go to the same partition, so I choose the key (for example order id) to keep related events in order.
  VI: Chỉ trong một partition. Message cùng key vào cùng partition, nên em chọn key (ví dụ order id) để giữ các event liên quan đúng thứ tự.
- *What is a consumer group?* → Consumers in a group share the partitions of a topic, each partition read by one member, so I scale by adding consumers up to the number of partitions. A different group reads the same data independently.
  VI: Các consumer trong một nhóm chia nhau partition của topic, mỗi partition do một thành viên đọc, nên scale bằng cách thêm consumer tới bằng số partition. Nhóm khác đọc cùng dữ liệu một cách độc lập.
- *What happens when a message keeps failing?* → Retry a limited number of times, then move it to a dead-letter queue for inspection, so one bad message does not block the rest.
  VI: Retry một số lần có giới hạn, rồi chuyển vào dead-letter queue để kiểm tra, để một message lỗi không chặn các message khác.
- *How do I avoid losing a message between my database and the broker?* → Use the outbox pattern: write the event in the same transaction as the data, and a separate relay publishes it. This gives at-least-once delivery.
  VI: Dùng outbox pattern: ghi event trong cùng transaction với dữ liệu, và một relay riêng gửi nó đi. Cách này cho at-least-once delivery.

### Comparable và Comparator

- *When do I choose `Comparable` and when `Comparator`?* → `Comparable` defines one natural order inside the class (for example by id). A `Comparator` is an external order I can pass in, so I can have many (by name, by date) without changing the class.
  VI: `Comparable` định nghĩa một thứ tự tự nhiên bên trong class (ví dụ theo id). `Comparator` là thứ tự bên ngoài có thể truyền vào, nên có được nhiều cách (theo tên, theo ngày) mà không sửa class.
- *What is the contract of `compareTo` that is easy to break?* → It must be consistent with `equals` when used in `TreeSet` or `TreeMap`: if `compareTo` returns 0 for two different objects, the tree treats them as duplicates and drops one.
  VI: Nó phải nhất quán với `equals` khi dùng trong `TreeSet` hay `TreeMap`: nếu `compareTo` trả 0 cho hai object khác nhau, cây coi chúng là trùng và bỏ một cái.
- *How do I sort by several fields?* → Chain comparators: `Comparator.comparing(Order::getStatus).thenComparing(Order::getCreatedAt, Comparator.reverseOrder())`. Handle nulls with `nullsLast`.
  VI: Nối comparator: `Comparator.comparing(Order::getStatus).thenComparing(Order::getCreatedAt, Comparator.reverseOrder())`. Xử lý null bằng `nullsLast`.
- *Why not return `a - b` in a comparator for ints?* → The subtraction can overflow and give the wrong sign. Use `Integer.compare(a, b)`.
  VI: Phép trừ có thể tràn số và cho dấu sai. Hãy dùng `Integer.compare(a, b)`.

### Collection bất biến: List.of, Arrays.asList, unmodifiableList

- *Is `Collections.unmodifiableList(list)` really immutable?* → No, it is only a read-only view. If someone changes the original list, the view changes too. `List.copyOf` makes an independent immutable copy.
  VI: Không, đó chỉ là một view chỉ đọc. Nếu ai đó sửa list gốc, view cũng đổi theo. `List.copyOf` tạo một bản sao bất biến độc lập.
- *What does `Arrays.asList` allow?* → It is a fixed-size list backed by the array: `set` works and writes through to the array, but `add` and `remove` throw `UnsupportedOperationException`.
  VI: Đó là list kích thước cố định dựa trên mảng: `set` chạy được và ghi thẳng vào mảng, nhưng `add` và `remove` ném `UnsupportedOperationException`.
- *Can `List.of` hold null?* → No, it throws `NullPointerException` on null elements, and `contains(null)` also throws. It is also immutable.
  VI: Không, nó ném `NullPointerException` với phần tử null, và `contains(null)` cũng ném. Nó cũng bất biến.
- *Why prefer immutable collections for return values?* → The caller cannot change my internal state, and the object is safe to share between threads without copying.
  VI: Bên gọi không sửa được trạng thái bên trong của mình, và object chia sẻ an toàn giữa các thread mà không cần sao chép.

### Tổng quan Collections: List, Set, Map, Queue

- *How do I choose between `ArrayDeque`, `LinkedList` and `PriorityQueue` for a queue?* → `ArrayDeque` for a plain FIFO queue or stack (fast, no null). `LinkedList` rarely. `PriorityQueue` when I always need the smallest or largest element next.
  VI: `ArrayDeque` cho queue FIFO hay stack thông thường (nhanh, không nhận null). `LinkedList` hiếm khi. `PriorityQueue` khi luôn cần phần tử nhỏ nhất hoặc lớn nhất tiếp theo.
- *What is the difference between `fail-fast` and `weakly consistent` iterators?* → Fail-fast iterators (`ArrayList`) throw `ConcurrentModificationException` when the collection changes. Concurrent collections iterate over a snapshot or tolerate changes without throwing.
  VI: Iterator fail-fast (`ArrayList`) ném `ConcurrentModificationException` khi collection bị đổi. Collection đồng thời duyệt trên snapshot hoặc chấp nhận thay đổi mà không ném lỗi.
- *Which collection keeps insertion order and which keeps sorted order?* → `LinkedHashMap` and `LinkedHashSet` keep insertion order. `TreeMap` and `TreeSet` keep sorted order. `HashMap` and `HashSet` guarantee no order.
  VI: `LinkedHashMap` và `LinkedHashSet` giữ thứ tự chèn. `TreeMap` và `TreeSet` giữ thứ tự sắp xếp. `HashMap` và `HashSet` không đảm bảo thứ tự nào.
- *Which Map would I use for an LRU cache?* → `LinkedHashMap` with access order and an overridden `removeEldestEntry`.
  VI: `LinkedHashMap` với access order và override `removeEldestEntry`.

### HashMap, Hashtable và ConcurrentHashMap khác gì nhau?

- *Why is `Hashtable` considered legacy?* → It locks the whole table on every method, which scales badly, and it forbids null keys and values. `ConcurrentHashMap` is the modern choice.
  VI: Nó khóa cả bảng ở mọi method nên scale kém, và cấm key, value null. `ConcurrentHashMap` là lựa chọn hiện đại.
- *How does `ConcurrentHashMap` stay thread-safe without one big lock?* → Reads are mostly lock-free, and writes use CAS on empty buckets and lock only the first node of a bucket, so different buckets update in parallel.
  VI: Đọc phần lớn không cần khóa, còn ghi dùng CAS cho bucket trống và chỉ khóa node đầu của một bucket, nên các bucket khác nhau được cập nhật song song.
- *Is `map.get` then `map.put` safe in `ConcurrentHashMap`?* → No, the pair is not atomic. Use atomic methods such as `putIfAbsent`, `computeIfAbsent` or `merge`.
  VI: Không, cặp đó không nguyên tử. Hãy dùng method nguyên tử như `putIfAbsent`, `computeIfAbsent` hay `merge`.

### Xử lý lỗi tập trung

- *How does `@ControllerAdvice` pick which handler runs?* → The most specific exception type wins. I add a handler for my domain exceptions and a general fallback for `Exception` that returns 500 without leaking internals.
  VI: Kiểu exception cụ thể nhất thắng. Em thêm handler cho exception nghiệp vụ và một handler dự phòng cho `Exception` trả 500 mà không lộ chi tiết bên trong.
- *What should an error response contain?* → A stable machine-readable code, a short message, the HTTP status, and a correlation id to find the logs. Never include stack traces or SQL.
  VI: Một mã lỗi ổn định cho máy đọc, một thông điệp ngắn, HTTP status, và correlation id để tìm log. Không bao giờ kèm stack trace hay SQL.
- *Which status codes do I map to business errors?* → 400 for invalid input, 404 when not found, 409 for a conflict such as a duplicate or version mismatch, 422 for a rule violation, and 5xx only for real server faults.
  VI: 400 cho đầu vào sai, 404 khi không tìm thấy, 409 cho xung đột như trùng hoặc lệch version, 422 cho vi phạm quy tắc, và 5xx chỉ cho lỗi server thật.
- *Where do I log the error?* → Once, in the central handler, with the correlation id. Logging and rethrowing at every layer produces duplicates.
  VI: Một lần, ở handler tập trung, kèm correlation id. Log rồi ném lại ở mọi tầng sẽ sinh log trùng.

### Cấu hình theo môi trường

- *What is the order of precedence for Spring Boot properties?* → Command-line arguments override environment variables, which override `application-<profile>.yml`, which override the default `application.yml`. So a deployment can override settings without rebuilding.
  VI: Tham số dòng lệnh đè biến môi trường, biến môi trường đè `application-<profile>.yml`, file đó đè `application.yml` mặc định. Nhờ vậy lúc deploy có thể đổi cấu hình mà không phải build lại.
- *How do I keep secrets out of the repository?* → Inject them through environment variables or a secret manager at deploy time. Never commit passwords, and keep placeholders in the config file.
  VI: Truyền vào qua biến môi trường hoặc secret manager lúc deploy. Không bao giờ commit mật khẩu, và để placeholder trong file cấu hình.
- *Why use `@ConfigurationProperties` over many `@Value`?* → It binds a group of properties to a typed class, supports validation and defaults, and is easier to test.
  VI: Nó gắn một nhóm property vào một class có kiểu, hỗ trợ validate và giá trị mặc định, và dễ test hơn.
- *Why must the same build run in every environment?* → Building once and changing only configuration guarantees that what I tested is what I deploy.
  VI: Build một lần và chỉ đổi cấu hình đảm bảo thứ em đã test chính là thứ em deploy.

### Spring Security với JWT

- *Why is a JWT stateless and what is the price?* → The server verifies the signature and reads claims without a session store, which scales easily. The price: a token cannot be revoked before expiry unless I keep a deny list or use short lifetimes with refresh tokens.
  VI: Server kiểm tra chữ ký và đọc claim mà không cần kho session, nên scale dễ. Cái giá: không thu hồi token trước hạn được, trừ khi giữ danh sách chặn hoặc dùng token sống ngắn kèm refresh token.
- *Where is the token checked in the Spring Security flow?* → In a custom filter placed before `UsernamePasswordAuthenticationFilter`. It validates the token and puts an `Authentication` into the `SecurityContext`.
  VI: Trong một filter tự viết đặt trước `UsernamePasswordAuthenticationFilter`. Nó kiểm tra token và đặt một `Authentication` vào `SecurityContext`.
- *What claims must I validate?* → Signature, expiry (`exp`), issuer (`iss`) and audience (`aud`). Reject the `none` algorithm and fix the allowed algorithm instead of trusting the header.
  VI: Chữ ký, hạn dùng (`exp`), bên phát hành (`iss`) và đối tượng nhận (`aud`). Từ chối thuật toán `none` và cố định thuật toán được phép thay vì tin header.
- *Authentication vs authorization?* → Authentication proves who the caller is. Authorization decides what they may do, with roles or scopes, for example `@PreAuthorize("hasRole('ADMIN')")`.
  VI: Authentication chứng minh bên gọi là ai. Authorization quyết định họ được làm gì, theo role hoặc scope, ví dụ `@PreAuthorize("hasRole('ADMIN')")`.
- *Where should the front end store the token?* → An HTTP-only secure cookie is safer against script theft than local storage, but then I must protect against cross-site request forgery.
  VI: Cookie HTTP-only, secure an toàn hơn local storage trước việc bị script đánh cắp, nhưng khi đó phải chống cross-site request forgery.

### Thiết kế REST API tốt

- *PUT vs PATCH vs POST?* → `PUT` replaces a resource and is idempotent. `PATCH` changes part of it. `POST` creates or runs an action and is not idempotent by default.
  VI: `PUT` thay thế cả tài nguyên và idempotent. `PATCH` sửa một phần. `POST` tạo mới hoặc chạy một hành động và mặc định không idempotent.
- *How do I make a POST safe to retry?* → Accept an idempotency key header and store the result of the first request under that key, so a repeat returns the same response.
  VI: Nhận header idempotency key và lưu kết quả của request đầu tiên theo key đó, để request lặp lại nhận cùng response.
- *How do I version an API?* → Put the version in the path (`/v1/orders`) or a header, and keep changes backward compatible (add fields, never repurpose them) so most clients do not need a new version.
  VI: Đặt version trong đường dẫn (`/v1/orders`) hoặc header, và giữ thay đổi tương thích ngược (thêm field, không bao giờ đổi nghĩa field cũ) để phần lớn client không cần version mới.
- *Offset or cursor pagination in an API?* → Cursor (keyset) for large or changing data because it is stable and fast. Offset is simpler for small, static lists.
  VI: Cursor (keyset) cho dữ liệu lớn hoặc hay thay đổi vì ổn định và nhanh. Offset đơn giản hơn cho danh sách nhỏ, ít đổi.
- *What does a good error contract look like?* → Consistent JSON with a code, message and details, proper HTTP status, and no internal details.
  VI: JSON thống nhất có mã lỗi, thông điệp và chi tiết, HTTP status đúng, và không có chi tiết nội bộ.

### Bảo mật luồng dữ liệu (secure data flow)

- *What do I protect at each layer?* → In transit with TLS, at rest with disk or column encryption, in logs by masking, and in access by least privilege and short-lived credentials.
  VI: Khi truyền thì dùng TLS, khi lưu thì mã hóa đĩa hoặc cột, trong log thì che đi, và về quyền truy cập thì quyền tối thiểu cùng thông tin đăng nhập sống ngắn.
- *Why hash passwords with bcrypt or argon2 rather than SHA-256?* → They are deliberately slow and use a salt, so brute force and rainbow tables are expensive. A fast hash lets attackers test billions of guesses.
  VI: Chúng cố tình chậm và có salt, nên brute force và rainbow table rất tốn kém. Hash nhanh cho phép kẻ tấn công thử hàng tỷ lần đoán.
- *How do I prevent SQL injection?* → Use parameterized queries or an ORM with bound parameters, never string concatenation. Validate input as defense in depth.
  VI: Dùng query có tham số hoặc ORM có bind tham số, không bao giờ nối chuỗi. Validate đầu vào như một lớp phòng thủ thêm.
- *What personal data should never appear in logs?* → Passwords, tokens, full card numbers and personal identifiers. Mask or hash them before logging.
  VI: Mật khẩu, token, số thẻ đầy đủ và thông tin định danh cá nhân. Che hoặc hash chúng trước khi log.

### Theo dõi hệ thống và xử lý sự cố production

- *What are the three pillars of observability?* → Metrics (numbers over time), logs (events), and traces (one request across services). Metrics tell me something is wrong, traces show where, logs show why.
  VI: Metric (con số theo thời gian), log (sự kiện) và trace (một request qua nhiều service). Metric cho biết có chuyện, trace chỉ ra ở đâu, log giải thích vì sao.
- *Which metrics do I watch for a service?* → Rate, errors and duration (RED) for requests, plus saturation such as CPU, memory, thread pool and connection pool usage.
  VI: Rate, errors và duration (RED) cho request, cộng thêm mức bão hòa như CPU, bộ nhớ, thread pool và connection pool.
- *How do I find the cause when latency rises suddenly?* → Check recent deployments and traffic, then the dependency latency in traces, then the database (slow queries, locks) and resource saturation. Roll back first if a deploy matches.
  VI: Xem các lần deploy gần đây và lưu lượng, rồi độ trễ của phụ thuộc trong trace, rồi tới DB (query chậm, khóa) và mức bão hòa tài nguyên. Nếu trùng với một lần deploy thì rollback trước.
- *What is a correlation id?* → An id created at the edge and passed through every service and log line, so I can follow one request across systems.
  VI: Một id được tạo ở cửa vào và truyền qua mọi service và mọi dòng log, để lần theo một request qua các hệ thống.
- *What makes a good alert?* → It signals user impact (error rate, latency), is actionable, and has a runbook. Alerts on every small cause cause fatigue.
  VI: Nó báo khi người dùng bị ảnh hưởng (tỷ lệ lỗi, độ trễ), xử lý được, và có runbook. Cảnh báo cho mọi nguyên nhân nhỏ sẽ gây mệt mỏi và bị lờ đi.

### Scale một service thế nào?

- *Vertical vs horizontal scaling?* → Vertical adds resources to one machine and is simple but has a limit and a single point of failure. Horizontal adds instances behind a load balancer and needs stateless services.
  VI: Scale dọc thêm tài nguyên cho một máy, đơn giản nhưng có giới hạn và là điểm lỗi duy nhất. Scale ngang thêm instance sau load balancer và cần service không trạng thái.
- *What stops a service from scaling horizontally?* → State kept in memory (sessions, local caches, local files), sticky assumptions, and a shared bottleneck such as a single database.
  VI: Trạng thái giữ trong bộ nhớ (session, cache cục bộ, file cục bộ), giả định request luôn về cùng một máy, và một điểm nghẽn dùng chung như một DB duy nhất.
- *Where is the bottleneck usually?* → The database. I add caching, read replicas, indexes and queues before sharding, and I measure first.
  VI: Database. Em thêm cache, read replica, index và queue trước khi tính đến sharding, và đo trước đã.
- *How do queues help scaling?* → They absorb bursts and let workers process at their own pace (load leveling), and I scale consumers by queue depth.
  VI: Chúng hấp thụ các đợt tăng đột biến và cho worker xử lý theo nhịp của mình (san tải), và em scale consumer theo độ sâu queue.

### Synchronous hay asynchronous giữa các service?

- *When do I choose asynchronous messaging over a direct call?* → When the caller does not need the result immediately, when the work is slow or spiky, or when I want services to keep working while another is down.
  VI: Khi bên gọi không cần kết quả ngay, khi việc chậm hoặc tải lên xuống thất thường, hoặc khi muốn các service vẫn chạy trong lúc một service khác chết.
- *What new problems does async bring?* → Duplicate messages, ordering, harder debugging and eventual consistency. I need idempotent consumers, correlation ids and dead-letter queues.
  VI: Message trùng, thứ tự, khó debug hơn và chỉ nhất quán sau cùng. Cần consumer idempotent, correlation id và dead-letter queue.
- *Why can chained synchronous calls reduce availability?* → The availability multiplies: if each of five services is 99.9%, the chain is about 99.5%, and latency adds up.
  VI: Độ sẵn sàng nhân với nhau: nếu năm service mỗi cái 99,9% thì cả chuỗi còn khoảng 99,5%, và độ trễ cộng dồn.

### Khi nào dùng MongoDB thay MySQL?

- *What does a document store do better?* → It stores nested data that changes shape without migrations and reads a whole aggregate in one lookup. It fits catalogs, content and event data.
  VI: Nó lưu dữ liệu lồng nhau, thay đổi hình dạng mà không cần migration, và đọc cả một aggregate trong một lần tra. Hợp với catalog, nội dung và dữ liệu event.
- *What do I give up?* → Joins and multi-document transactions are weaker or costlier, and the schema is enforced only by my code, so data quality needs discipline.
  VI: Join và transaction nhiều document yếu hơn hoặc tốn hơn, và schema chỉ được đảm bảo bởi code của mình, nên chất lượng dữ liệu cần kỷ luật.
- *How do I decide?* → Follow the access pattern: strongly relational data with transactions and reporting goes to MySQL. Flexible, aggregate-shaped, read-heavy data may fit MongoDB.
  VI: Theo cách truy cập: dữ liệu quan hệ chặt, cần transaction và báo cáo thì vào MySQL. Dữ liệu linh hoạt, theo dạng aggregate, đọc nhiều thì có thể hợp MongoDB.

### Composite index và quy tắc leftmost prefix

- *Why does column order in a composite index matter?* → The index is sorted by the first column, then the second within it. A query can use it only from the left: `(a, b, c)` helps `a`, `a, b` and `a, b, c`, but not `b` alone.
  VI: Index được sắp theo cột đầu, rồi theo cột thứ hai bên trong đó. Query chỉ dùng được từ trái sang: `(a, b, c)` giúp cho `a`, `a, b` và `a, b, c`, nhưng không giúp `b` một mình.
- *How do I order columns?* → Equality columns first, then the range column, and put the more selective column earlier when equal. A range condition stops the use of columns after it.
  VI: Cột so sánh bằng trước, rồi tới cột khoảng; nếu ngang nhau thì cột chọn lọc hơn đứng trước. Điều kiện khoảng làm các cột sau nó không còn dùng được.
- *Can one composite index replace several single indexes?* → Often yes for queries that share the leftmost columns, and it costs fewer writes than many separate indexes.
  VI: Thường là được, với các query dùng chung các cột bên trái, và nó tốn ít chi phí ghi hơn nhiều index riêng lẻ.

### Unit test và integration test

- *What belongs in a unit test and what in an integration test?* → A unit test checks one class with dependencies mocked and runs in milliseconds. An integration test checks real wiring such as the repository with a database, or the HTTP layer.
  VI: Unit test kiểm tra một class với phụ thuộc được mock và chạy trong mili giây. Integration test kiểm tra kết nối thật, như repository với DB, hoặc tầng HTTP.
- *How do I test a repository without sharing state between tests?* → Use Testcontainers with a real database, wrap each test in a transaction that rolls back or reset data in setup, and never rely on test order.
  VI: Dùng Testcontainers với DB thật, bọc mỗi test trong transaction rồi rollback hoặc reset dữ liệu lúc setup, và không bao giờ dựa vào thứ tự chạy test.
- *What do I mock and what not?* → Mock slow or external boundaries (HTTP clients, message brokers). Do not mock the class under test or simple value objects.
  VI: Mock các ranh giới chậm hoặc bên ngoài (HTTP client, message broker). Không mock chính class đang test hay các value object đơn giản.
- *`@SpringBootTest` vs a slice test?* → `@SpringBootTest` loads the whole context and is slow. Slices such as `@WebMvcTest` or `@DataJpaTest` load only the layer I test.
  VI: `@SpringBootTest` tải cả context và chậm. Các slice như `@WebMvcTest` hay `@DataJpaTest` chỉ tải đúng tầng đang test.

### API gateway làm gì?

- *What should stay out of the gateway?* → Business logic. It handles cross-cutting concerns such as routing, authentication, rate limiting and TLS, otherwise it becomes a bottleneck and a monolith.
  VI: Logic nghiệp vụ. Gateway lo các việc xuyên suốt như định tuyến, xác thực, rate limiting và TLS, nếu không nó sẽ thành điểm nghẽn và một khối monolith.
- *What is the risk of a gateway?* → It is a single entry point: it must be highly available, scaled horizontally, and kept fast.
  VI: Nó là cửa vào duy nhất: phải sẵn sàng cao, scale ngang được và luôn nhanh.
- *Gateway vs BFF?* → A gateway is generic for all clients. A backend-for-frontend is tailored to one client type (web, mobile) and shapes responses for it.
  VI: Gateway là chung cho mọi client. Backend-for-frontend được may đo cho một loại client (web, mobile) và định hình response cho nó.

### hashmap-hoat-dong-the-nao
- *Why can two different keys have the same hashCode?* → `hashCode()` is an `int`, so there are only 2^32 possible values while the number of possible keys is unlimited, so collisions are unavoidable (the pigeonhole principle). For example `"Aa"` and `"BB"` both hash to 2112. Even different hashes can land in the same bucket, because the index uses only the low bits: `hash & (n - 1)`. That is why HashMap always confirms the key with `equals` inside the bucket.
  VI: `hashCode()` là `int`, nên chỉ có 2^32 giá trị trong khi số key có thể có là vô hạn, nên va chạm là không tránh được (nguyên lý chuồng bồ câu). Ví dụ `"Aa"` và `"BB"` cùng có hash 2112. Kể cả hash khác nhau vẫn có thể rơi vào cùng bucket, vì vị trí chỉ dùng các bit thấp: `hash & (n - 1)`. Vì thế HashMap luôn xác nhận key bằng `equals` bên trong bucket.
- *Why is the default load factor 0.75?* → It is a trade-off between memory and speed. A lower value wastes space on empty buckets; a higher value makes buckets longer and lookups slower. At 0.75 the expected bucket length stays well below one.
  VI: Đó là điểm cân bằng giữa bộ nhớ và tốc độ. Thấp hơn thì phí chỗ cho bucket trống; cao hơn thì bucket dài ra và tra cứu chậm hơn. Ở 0,75, độ dài kỳ vọng của bucket vẫn dưới một khá xa.
- *Why does HashMap allow one null key?* → `null` gets hash 0 and always goes to bucket 0, so it needs no `hashCode()` call. ConcurrentHashMap forbids null because `get` returning null could not tell "missing" from "mapped to null" without a race.
  VI: `null` có hash 0 và luôn vào bucket 0, nên không cần gọi `hashCode()`. ConcurrentHashMap cấm null vì `get` trả null sẽ không phân biệt được "không có" với "giá trị là null" mà không bị race.

### hashmap-hashtable-va-concurrenthashmap-khac-gi-nhau
- *What can go wrong when two threads write a plain HashMap?* → Updates can be lost, size can be wrong, and a concurrent resize can corrupt the bucket links. Before Java 8 that could even create a cycle and an infinite loop in `get`.
  VI: Cập nhật có thể bị mất, size có thể sai, và resize đồng thời có thể làm hỏng liên kết trong bucket. Trước Java 8, việc đó còn có thể tạo vòng và lặp vô hạn trong `get`.
- *Why does ConcurrentHashMap not allow null keys or values?* → In a concurrent map `get(k) == null` would be ambiguous: missing, or mapped to null? Checking with `containsKey` afterwards is not atomic, so null is simply forbidden.
  VI: Trong map đồng thời, `get(k) == null` sẽ mơ hồ: không có, hay giá trị là null? Kiểm tra lại bằng `containsKey` không nguyên tử, nên null bị cấm luôn.

### concurrentmodificationexception-va-fail-fast
- *How does the iterator detect the change?* → The collection increments `modCount` on every structural change. The iterator stores the value when it is created and compares it on each `next()`; a mismatch throws.
  VI: Collection tăng `modCount` mỗi lần thay đổi cấu trúc. Iterator lưu giá trị đó lúc được tạo và so sánh ở mỗi lần `next()`; lệch là ném lỗi.
- *Why does iterator.remove() not throw?* → It removes the element and updates the iterator's expected count at the same time, so the iterator stays consistent with the collection.
  VI: Nó vừa xóa phần tử vừa cập nhật số đếm mong đợi của iterator cùng lúc, nên iterator vẫn khớp với collection.
- *Is fail-fast a thread-safety guarantee?* → No. It is best-effort and can miss races. For concurrent use choose `ConcurrentHashMap` (weakly consistent iterators) or `CopyOnWriteArrayList` (iterates over a snapshot, good when reads far outnumber writes).
  VI: Không. Nó chỉ cố gắng hết mức và có thể bỏ sót race. Dùng đồng thời thì chọn `ConcurrentHashMap` (iterator weakly consistent) hoặc `CopyOnWriteArrayList` (duyệt trên snapshot, hợp khi đọc nhiều hơn ghi rất nhiều).
- *Why can removing in a for-each loop sometimes not throw?* → If you remove the second-to-last element, `hasNext()` returns false before the check runs, so the loop just ends silently and skips the last element. That is why you should never rely on the exception.
  VI: Nếu xóa phần tử áp chót, `hasNext()` trả false trước khi kịp kiểm tra, nên vòng lặp kết thúc im lặng và bỏ qua phần tử cuối. Vì thế đừng bao giờ dựa vào exception này.

### arraylist-va-linkedlist
- *Why is ArrayList usually faster even for inserts in the middle?* → Shifting elements is a single memory copy over contiguous data that the CPU cache handles well, while LinkedList must chase pointers node by node to find the position, with a cache miss at almost every step.
  VI: Dời phần tử là một lần chép bộ nhớ trên dữ liệu liền nhau mà cache CPU xử lý tốt, còn LinkedList phải lần theo con trỏ từng node để tìm vị trí, gần như bước nào cũng cache miss.

### hashset-linkedhashset-treeset-va-hashmap-linkedhashmap-treem
- *Why is TreeMap O(log n) and not O(1)?* → It keeps keys sorted in a red-black tree, a balanced binary search tree whose height stays about log n. The ordering is what buys range queries such as `subMap`, `headMap` and `floorKey`.
  VI: Nó giữ key có thứ tự trong cây đỏ-đen, một cây nhị phân tìm kiếm cân bằng có chiều cao khoảng log n. Chính thứ tự đó cho phép truy vấn khoảng như `subMap`, `headMap` và `floorKey`.

### synchronized-volatile-reentrantlock-va-atomic
- *Why is count++ not atomic?* → It is three steps: read, add one, write back. Two threads can read the same value and both write value + 1, so one increment is lost.
  VI: Nó gồm ba bước: đọc, cộng một, ghi lại. Hai thread có thể cùng đọc một giá trị rồi cùng ghi giá trị + 1, nên mất một lần tăng.
- *Why is volatile enough for a stop flag but not for a counter?* → A flag is a single write read by others, so visibility is all that is needed. A counter needs read-modify-write as one step, which volatile does not provide.
  VI: Cờ chỉ là một lần ghi được các thread khác đọc, nên chỉ cần visibility. Bộ đếm cần đọc-sửa-ghi trong một bước, điều mà volatile không cung cấp.

### thread-pool-va-executorservice
- *Why reuse threads instead of creating one per task?* → A platform thread maps to an OS thread with its own stack (often about 1 MB) and costly creation. Reusing a bounded set also caps concurrency, so load spikes queue up instead of exhausting memory and CPU.
  VI: Một platform thread ứng với một thread của hệ điều hành, có stack riêng (thường khoảng 1 MB) và tạo ra rất tốn. Dùng lại một tập có giới hạn còn chặn mức đồng thời, nên đợt tải tăng sẽ xếp hàng thay vì làm cạn bộ nhớ và CPU.
- *Why does the pool fill the queue before adding threads beyond core size?* → The design assumes core threads are enough for steady load and the queue absorbs short bursts. Extra threads are a last resort when the queue is full. With an unbounded queue the max size is never reached.
  VI: Thiết kế giả định core thread đủ cho tải ổn định, còn queue hấp thụ các đợt tăng ngắn. Thread thêm là phương án cuối khi queue đầy. Với queue không giới hạn thì không bao giờ đạt tới max size.

### completablefuture
- *Why is CompletableFuture better than a plain Future?* → A `Future` can only be checked or blocked on with `get()`. CompletableFuture can be chained, combined and given error handling and timeouts without blocking a thread at each step.
  VI: `Future` chỉ kiểm tra được hoặc chặn chờ bằng `get()`. CompletableFuture nối chuỗi, kết hợp, xử lý lỗi và đặt timeout được mà không chặn thread ở mỗi bước.

### bo-nho-jvm-va-gc
- *Why does GC stop the application at all?* → To find live objects safely the collector needs a consistent view of references. Modern collectors do most work concurrently and pause only briefly at safepoints; ZGC keeps pauses around a millisecond.
  VI: Để tìm object còn sống một cách an toàn, collector cần một cái nhìn nhất quán về các tham chiếu. Collector hiện đại làm phần lớn việc song song và chỉ dừng ngắn ở safepoint; ZGC giữ thời gian dừng khoảng một mili giây.
- *Can Java leak memory if GC exists?* → Yes. GC frees only unreachable objects. Anything still referenced, such as a growing static map, an unbounded cache, listeners never removed or ThreadLocal values in pooled threads, stays forever.
  VI: Có. GC chỉ giải phóng object không còn tới được. Thứ gì còn được tham chiếu, như map static phình dần, cache không giới hạn, listener không bao giờ gỡ hay giá trị ThreadLocal trong thread của pool, sẽ ở lại mãi.

### vi-sao-string-bat-bien-immutable
- *How is String made immutable?* → The class is `final`, the internal `byte[]` is `private final` and never exposed, and every method that seems to modify returns a new String.
  VI: Class là `final`, mảng `byte[]` bên trong là `private final` và không bao giờ lộ ra, và mọi method có vẻ sửa chuỗi đều trả về một String mới.
- *Why does immutability matter for security?* → Strings carry file paths, URLs, class names and SQL. If they were mutable, code could validate a value and then have it changed by another reference before it is used.
  VI: String chứa đường dẫn file, URL, tên class và SQL. Nếu thay đổi được, code có thể kiểm tra một giá trị rồi bị một tham chiếu khác sửa trước khi dùng.
- *Why can the hash code be cached?* → The content never changes, so the hash computed the first time stays correct. That makes String a fast HashMap key.
  VI: Nội dung không bao giờ đổi, nên hash tính lần đầu luôn đúng. Điều đó làm String thành key HashMap nhanh.
- *What does the String pool save, and what does intern() do?* → Equal literals share one object, so many repeated strings cost memory once. `intern()` returns the pooled copy, which can reduce memory for many duplicate values but costs a lookup.
  VI: Các literal bằng nhau dùng chung một object, nên nhiều chuỗi lặp lại chỉ tốn bộ nhớ một lần. `intern()` trả về bản trong pool, có thể giảm bộ nhớ khi có nhiều giá trị trùng nhưng tốn một lần tra cứu.

### string-stringbuilder-va-stringbuffer
- *Why is += on a String in a loop O(n squared)?* → Each iteration creates a new String and copies all characters so far, so the total copied grows with the square of the length. StringBuilder appends into a buffer that grows by doubling, so the total is linear.
  VI: Mỗi vòng lặp tạo một String mới và chép toàn bộ ký tự tới lúc đó, nên tổng số ký tự phải chép tăng theo bình phương độ dài. StringBuilder nối vào một buffer tăng gấp đôi khi đầy, nên tổng là tuyến tính.

### checked-va-unchecked-exception
- *Why do many teams avoid checked exceptions in modern Java?* → They force every layer to declare or wrap them, leak implementation details into signatures, and do not work with lambdas and streams. Unchecked exceptions with one central handler keep code simpler.
  VI: Chúng buộc mọi tầng phải khai báo hoặc bọc lại, làm lộ chi tiết cài đặt vào chữ ký method, và không dùng được với lambda và stream. Unchecked exception cùng một handler tập trung giữ code đơn giản hơn.

### stream-api
- *Why is a stream usable only once?* → A stream is a one-pass view over its source, not a container. It may be reading a file or a generator that cannot be rewound, so after a terminal operation it is closed; create a new stream from the source instead.
  VI: Stream là một cái nhìn đi một lượt qua nguồn dữ liệu, không phải container. Nó có thể đang đọc file hay một generator không tua lại được, nên sau thao tác kết thúc nó bị đóng; hãy tạo stream mới từ nguồn.

### threadlocal-va-ro-ri-bo-nho
- *Why is the key of ThreadLocalMap a weak reference but the value is not?* → If the ThreadLocal object is no longer used, the weak key lets it be collected. The value is still strongly referenced by the thread's map until the entry is cleaned, which is exactly the leak that `remove()` prevents.
  VI: Nếu object ThreadLocal không còn được dùng, key yếu cho phép nó bị thu hồi. Value vẫn bị map của thread tham chiếu mạnh tới khi entry được dọn, và đó chính là chỗ rò mà `remove()` ngăn được.

### solid
- *Why does SOLID matter in a Spring service?* → It keeps change local: a new rule becomes a new bean implementing an interface instead of another branch in a big class, and constructor-injected interfaces make unit tests easy with mocks.
  VI: Nó giữ thay đổi ở đúng một chỗ: quy tắc mới trở thành một bean mới cài một interface, thay vì thêm một nhánh vào class lớn, và interface inject qua constructor giúp unit test dễ với mock.
- *When is applying SOLID over-engineering?* → When every class gets an interface with one implementation and no second one is likely. Add the abstraction when a second variant or a test seam actually needs it.
  VI: Khi class nào cũng có một interface chỉ với một cài đặt và khó có cài đặt thứ hai. Hãy thêm lớp trừu tượng khi thật sự cần một biến thể thứ hai hoặc một điểm cắt cho test.

### design-pattern-hay-hoi
- *Why prefer composition over inheritance?* → Inheritance ties the subclass to the parent's internals and fixes the behavior at compile time. Composition (Strategy, Decorator) lets you combine and swap behaviors at runtime and test each part alone.
  VI: Kế thừa gắn class con với chi tiết bên trong của class cha và cố định hành vi lúc compile. Composition (Strategy, Decorator) cho phép kết hợp và thay hành vi lúc chạy, và test từng phần riêng.

### ioc-va-dependency-injection
- *Why is it called inversion of control?* → Normally your code controls creating and finding its dependencies. With IoC that control is inverted: the framework creates objects and calls your code, the "Hollywood principle": do not call us, we will call you.
  VI: Bình thường code của mình tự lo tạo và tìm phụ thuộc. Với IoC, quyền đó bị đảo ngược: framework tạo object và gọi code của mình, đúng "nguyên tắc Hollywood": đừng gọi chúng tôi, chúng tôi sẽ gọi bạn.

### bean-scope-va-singleton-co-thread-safe-khong
- *Why is singleton the default scope?* → Most beans are stateless services, so one shared instance saves memory and creation time, and the container can fully manage and proxy it.
  VI: Phần lớn bean là service không trạng thái, nên một instance dùng chung tiết kiệm bộ nhớ và thời gian tạo, và container quản lý cũng như tạo proxy cho nó trọn vẹn.

### aop-va-proxy
- *Why does Spring use proxies instead of weaving bytecode like AspectJ?* → Proxies need no special compiler or agent and work with plain Java, which covers most needs such as transactions. AspectJ weaving can advise self-calls, private methods and field access, but adds build complexity.
  VI: Proxy không cần compiler hay agent đặc biệt và chạy với Java thường, đủ cho phần lớn nhu cầu như transaction. AspectJ weaving can thiệp được cả gọi nội bộ, method private và truy cập field, nhưng làm build phức tạp hơn.

### n-1-query-trong-jpa-hibernate
- *Why does N+1 often go unnoticed until production?* → With a few rows in development the extra queries are fast. With real data the count grows with the result size, and each query adds a network round-trip, so a page that ran 10 queries now runs 1,000.
  VI: Với vài dòng ở môi trường dev, các query thêm chạy nhanh. Với dữ liệu thật, số query tăng theo kích thước kết quả, và mỗi query thêm một vòng mạng, nên trang từng chạy 10 query giờ chạy 1.000.

### xu-ly-loi-tap-trung
- *Why not return the exception message directly to the client?* → Internal messages can leak SQL, class names or data. Return a stable error code and a safe message, log the details with a trace id, and let the client use the code.
  VI: Thông điệp nội bộ có thể lộ SQL, tên class hay dữ liệu. Hãy trả mã lỗi ổn định và thông điệp an toàn, log chi tiết kèm trace id, và để client dựa vào mã lỗi.

### spring-security-voi-jwt
- *How does the server verify a JWT without a database?* → The token carries header, claims and a signature. The server recomputes or verifies the signature with its secret (HS256) or the issuer's public key (RS256). If any claim was changed, the signature no longer matches.
  VI: Token mang header, claim và chữ ký. Server tính lại hoặc kiểm tra chữ ký bằng secret của mình (HS256) hoặc public key của bên phát hành (RS256). Nếu claim nào bị sửa, chữ ký sẽ không còn khớp.

### luong-request-trong-spring-mvc
- *Why have a single front controller?* → One entry point lets the framework apply mapping, conversion, validation, interceptors and error handling the same way for every endpoint, instead of each servlet doing it differently.
  VI: Một cửa vào duy nhất cho phép framework áp dụng mapping, chuyển đổi, validate, interceptor và xử lý lỗi giống nhau cho mọi endpoint, thay vì mỗi servlet làm một kiểu.

### vong-doi-entity-jpa-lazy-loading-va-dirty-checking
- *Why does dirty checking cost memory and CPU?* → Hibernate keeps a snapshot copy of every managed entity and compares all of them at flush. Loading thousands of entities in one transaction makes flush slow; use read-only transactions or projections for large reads.
  VI: Hibernate giữ một bản snapshot của mọi entity được quản lý và so sánh tất cả lúc flush. Tải hàng nghìn entity trong một transaction làm flush chậm; với lượng đọc lớn hãy dùng transaction chỉ đọc hoặc projection.

### synchronized-volatile-reentrantlock-atomicinteger
- *Why is a volatile flag correct for stopping a thread?* → Only one thread writes it and others just need to see the new value, which volatile guarantees. Without volatile the loop may keep reading a cached false forever.
  VI: Chỉ một thread ghi, các thread khác chỉ cần thấy giá trị mới, và volatile đảm bảo điều đó. Thiếu volatile, vòng lặp có thể mãi đọc giá trị false đã cache.
- *Why use tryLock with a timeout?* → So a thread does not wait forever: if it cannot get the lock in time it gives up, logs or retries, which also breaks potential deadlocks.
  VI: Để thread không chờ mãi: không lấy được lock đúng hạn thì bỏ cuộc, log hoặc thử lại, việc này cũng phá được nguy cơ deadlock.
- *When does AtomicInteger become slow?* → Under heavy contention many CAS attempts fail and retry. `LongAdder` spreads updates across cells and is faster for counters written by many threads.
  VI: Khi tranh chấp cao, nhiều lần CAS thất bại và thử lại. `LongAdder` rải cập nhật ra nhiều ô và nhanh hơn cho bộ đếm được nhiều thread cùng ghi.

### jdk-dynamic-proxy-va-cglib
- *Why doesn't @Transactional work on a private method?* → The proxy can only intercept calls that come from outside through an overridable method. A private method is called directly inside the object.
  VI: Proxy chỉ chặn được lời gọi từ bên ngoài, qua method override được. Method private được gọi trực tiếp bên trong object.
- *Why does Spring Boot default to CGLIB?* → It works whether or not the bean has an interface, and injecting by the concrete class does not fail. The cost is that final classes and methods cannot be proxied.
  VI: Nó chạy được dù bean có interface hay không, và inject theo class cụ thể không bị lỗi. Cái giá là class và method final không tạo proxy được.
- *How does a JDK dynamic proxy work?* → `Proxy.newProxyInstance` creates a class at runtime implementing the given interfaces; every call goes to an `InvocationHandler`, which runs the extra behavior and calls the real object with reflection.
  VI: `Proxy.newProxyInstance` tạo một class lúc chạy cài các interface được truyền vào; mọi lời gọi đi tới một `InvocationHandler`, nơi chạy phần hành vi thêm rồi gọi object thật bằng reflection.

### singleton-va-prototype-bean
- *You inject a prototype bean into a singleton. How many prototype instances do you get?* → Only one, created when the singleton was built. To get a new one each time, use `ObjectProvider<T>.getObject()` or `@Lookup`.
  VI: Chỉ một, được tạo lúc dựng singleton. Muốn có bean mới mỗi lần, dùng `ObjectProvider<T>.getObject()` hoặc `@Lookup`.
- *Why does Spring not destroy prototype beans?* → It does not keep a reference after handing them out, so it cannot know when they are no longer used. The caller must release their resources.
  VI: Nó không giữ tham chiếu sau khi giao bean đi, nên không biết lúc nào bean hết được dùng. Bên gọi phải tự giải phóng resource.

### so-sanh-chuyen-sau-java-va-spring-checked-va-unchecked-exception
- *A service throws a checked exception inside @Transactional and the data is still saved. Why?* → Checked exceptions do not trigger rollback by default. Add `rollbackFor = Exception.class` or throw an unchecked business exception.
  VI: Mặc định checked exception không gây rollback. Thêm `rollbackFor = Exception.class`, hoặc ném exception nghiệp vụ dạng unchecked.
- *Why did Spring choose this default?* → It follows the EJB convention: a checked exception is an expected business outcome the caller may handle, while a runtime exception signals an unexpected failure that should undo the work.
  VI: Nó theo quy ước của EJB: checked exception là kết quả nghiệp vụ được dự kiến mà bên gọi có thể xử lý, còn runtime exception báo một lỗi bất ngờ cần hoàn tác công việc.

### index-trong-mysql-hoat-dong-the-nao
- *Why does every extra index slow down writes?* → Each insert, update of an indexed column or delete must also update every index tree, which means more page writes and more locks. Keep only indexes that real queries use.
  VI: Mỗi lần insert, update cột có index hay delete đều phải cập nhật thêm mọi cây index, nghĩa là ghi nhiều trang hơn và khóa nhiều hơn. Chỉ giữ những index mà query thật sự dùng.

### composite-index-va-quy-tac-leftmost-prefix
- *Why does a range condition stop the following columns from filtering?* → After a range on the second column the matching entries are no longer sorted by the third column, so the index can only scan the range; later columns are checked row by row (or with index condition pushdown).
  VI: Sau điều kiện khoảng trên cột thứ hai, các phần tử khớp không còn được sắp theo cột thứ ba, nên index chỉ quét được khoảng đó; các cột sau được kiểm tra từng dòng (hoặc bằng index condition pushdown).

### isolation-level-va-cac-hien-tuong-doc
- *Why do some teams switch MySQL to READ COMMITTED?* → It takes fewer gap locks, so fewer deadlocks and less waiting under heavy writes, and each statement sees the latest committed data. The price is non-repeatable reads inside a transaction.
  VI: Nó lấy ít gap lock hơn, nên ít deadlock và ít chờ hơn khi ghi nhiều, và mỗi câu lệnh thấy dữ liệu đã commit mới nhất. Cái giá là non-repeatable read bên trong một transaction.

### deadlock-trong-db-xu-ly-the-nao
- *Why does a missing index make deadlocks more likely?* → Without an index InnoDB has to scan and lock many more rows (and gaps) to find the target, so two transactions overlap on locks far more often.
  VI: Không có index, InnoDB phải quét và khóa nhiều dòng (và khoảng trống) hơn hẳn để tìm dòng cần, nên hai transaction đụng khóa nhau thường xuyên hơn nhiều.

### khi-nao-dung-mongodb-thay-mysql
- *Why is embedding fast in MongoDB and when does it hurt?* → One document holds the whole aggregate, so one read returns it without joins. It hurts when the embedded array grows without limit (the 16 MB document limit and costly rewrites) or the data is shared by many parents.
  VI: Một document chứa trọn aggregate, nên một lần đọc trả về hết mà không cần join. Nó gây hại khi mảng nhúng tăng không giới hạn (giới hạn 16 MB và ghi lại tốn kém) hoặc dữ liệu được nhiều cha dùng chung.

### cache-voi-redis
- *Why is TTL still needed if I delete the key on every write?* → A delete can fail or race with a read that writes back an old value. A TTL bounds how long stale data can survive, and also frees memory for data nobody reads.
  VI: Lệnh xóa có thể thất bại, hoặc race với một lần đọc ghi lại giá trị cũ. TTL giới hạn thời gian dữ liệu cũ có thể tồn tại, và còn giải phóng bộ nhớ cho dữ liệu không ai đọc.

### distributed-lock-bang-redis
- *Why is a Redis lock not enough for strict correctness?* → A GC pause or network delay can make the lock expire while the holder still thinks it owns it, so two workers act at once. Use a fencing token or a database constraint or version check as the final guard.
  VI: Một lần GC pause hay trễ mạng có thể làm lock hết hạn trong khi bên giữ vẫn tưởng mình đang giữ, nên hai worker cùng làm. Hãy dùng fencing token, hoặc constraint hay kiểm tra version trong DB làm chốt chặn cuối.

### rate-limiting
- *Why return 429 instead of just slowing the request?* → Holding requests open keeps threads and connections busy, which is the overload you are trying to avoid. A fast 429 with `Retry-After` frees resources and tells a good client exactly when to retry.
  VI: Giữ request mở làm thread và connection bận, chính là tình trạng quá tải đang muốn tránh. Trả 429 nhanh kèm `Retry-After` giải phóng tài nguyên và báo cho client tử tế biết chính xác lúc nào thử lại.

### service-discovery-va-load-balancing
- *Why is a health check not just "the process is running"?* → A process can be up but unable to serve, for example with a full connection pool or a dead database. Readiness should check what the instance needs to answer requests, so traffic goes only to instances that can really serve.
  VI: Process có thể đang chạy mà không phục vụ được, ví dụ connection pool đầy hoặc DB chết. Readiness nên kiểm tra những gì instance cần để trả lời request, để traffic chỉ tới instance thật sự phục vụ được.

### thiet-ke-rest-api-tot
- *Why does it matter that GET is safe and PUT is idempotent?* → Browsers, proxies and clients may retry or prefetch based on these meanings. A GET that changes data or a non-idempotent PUT turns a harmless retry into a duplicate change.
  VI: Trình duyệt, proxy và client có thể retry hoặc tải trước dựa trên các ý nghĩa này. Một GET làm đổi dữ liệu hay một PUT không idempotent biến lần retry vô hại thành một thay đổi trùng.

### bao-mat-luong-du-lieu-secure-data-flow
- *Why validate input on the server even if the front end validates it?* → Anyone can call the API directly with any payload. Client-side checks are for user experience; the server is the only place that can enforce rules.
  VI: Ai cũng có thể gọi API trực tiếp với payload bất kỳ. Kiểm tra phía client là để trải nghiệm người dùng; server là nơi duy nhất thực thi được quy tắc.

### goi-service-khac-bi-cham-hoac-chet-thi-sao
- *Why add jitter to retry backoff?* → If many clients fail at once and retry on the same schedule, their retries arrive together and hit the recovering service in waves. Random jitter spreads them out.
  VI: Nếu nhiều client cùng lỗi một lúc và retry theo cùng lịch, các lần retry đến cùng nhau và đánh vào service đang hồi phục theo từng đợt. Jitter ngẫu nhiên rải chúng ra.

### tich-hop-voi-he-thong-co-san-enterprise-integration
- *Why put an adapter between my code and an external system?* → It keeps the external format, quirks and errors in one class. My domain depends on my own interface, so changing partner or API version means writing a new adapter, not touching business logic.
  VI: Nó giữ định dạng, các điểm kỳ quặc và lỗi của hệ thống bên ngoài trong một class. Domain của mình phụ thuộc vào interface của chính mình, nên đổi đối tác hay version API chỉ cần viết adapter mới, không đụng tới logic nghiệp vụ.
- *How do I make the integration reliable?* → Set timeouts, retry only idempotent calls, log every request and response with a correlation id, store what was sent, and run a periodic reconciliation to catch anything missed.
  VI: Đặt timeout, chỉ retry lời gọi idempotent, log mọi request và response kèm correlation id, lưu lại những gì đã gửi, và chạy đối soát định kỳ để bắt những gì bị sót.
- *How do I test against an external system I do not control?* → Unit test the adapter's mapping with recorded responses, use a stub server such as WireMock for error and timeout cases, and keep a small contract test against the partner's sandbox.
  VI: Unit test phần mapping của adapter bằng response đã ghi lại, dùng stub server như WireMock cho các trường hợp lỗi và timeout, và giữ một contract test nhỏ với sandbox của đối tác.
- *What if the external system has no idempotency support?* → Keep my own record of each request with a unique reference, check it before resending, and reconcile by reference so a retry after a timeout does not create a duplicate.
  VI: Tự lưu bản ghi cho mỗi request với một mã tham chiếu duy nhất, kiểm tra trước khi gửi lại, và đối soát theo mã đó để retry sau timeout không tạo bản trùng.

### theo-doi-he-thong-va-xu-ly-su-co-production
- *Why mitigate before finding the root cause?* → Users are affected every minute the incident lasts. Rolling back, disabling a feature or scaling up stops the damage; the root cause can then be found calmly from logs and metrics.
  VI: Người dùng bị ảnh hưởng mỗi phút sự cố còn kéo dài. Rollback, tắt một tính năng hay scale lên sẽ chặn thiệt hại; sau đó mới bình tĩnh tìm nguyên nhân gốc từ log và metric.

### scale-mot-service-the-nao
- *Why must a service be stateless to scale out?* → With several instances behind a load balancer, the next request may land on any of them. State kept in one instance's memory, like a session, is missing on the others.
  VI: Khi có nhiều instance sau load balancer, request tiếp theo có thể rơi vào bất kỳ instance nào. Trạng thái giữ trong bộ nhớ của một instance, như session, sẽ không có ở các instance khác.

### optimistic-va-pessimistic-locking
- *Why is optimistic locking a poor fit for a hot row?* → When many transactions update the same row, most version checks fail and retry, wasting work. Waiting on a row lock, or one atomic `UPDATE … SET qty = qty - ? WHERE qty >= ?`, is cheaper.
  VI: Khi nhiều transaction cùng cập nhật một dòng, phần lớn lần kiểm tra version thất bại và phải thử lại, phí công. Chờ khóa dòng, hoặc một câu `UPDATE … SET qty = qty - ? WHERE qty >= ?` nguyên tử, rẻ hơn.

### sqs-rabbitmq-va-kafka
- *Why can Kafka keep order only within a partition?* → Each partition is an append-only log read by one consumer in a group, so its order is preserved. Across partitions consumers run in parallel, so use the same key (such as the order id) to keep related events in one partition.
  VI: Mỗi partition là một log chỉ ghi nối, được một consumer trong nhóm đọc, nên thứ tự được giữ. Giữa các partition, consumer chạy song song, nên dùng cùng key (như order id) để giữ các event liên quan trong một partition.

### giao-tiep-dong-bo-va-bat-dong-bo-giua-service
- *Service A saves to its database and then sends a message, but sending fails. What now?* → The data and the event are out of sync. The outbox pattern fixes it: save the event in an outbox table in the same transaction, and a separate job publishes it later.
  VI: Dữ liệu và event đã lệch nhau. Outbox pattern giải quyết việc này: lưu event vào bảng outbox trong cùng transaction, rồi một job riêng gửi đi sau.
- *Why can the caller not just wait for an async result?* → That turns it back into a synchronous call with extra parts. If the user needs feedback, return 202 Accepted with a status link, or notify later by push or webhook.
  VI: Làm vậy là biến nó lại thành lời gọi đồng bộ, chỉ thêm nhiều bộ phận. Nếu người dùng cần phản hồi, trả 202 Accepted kèm link trạng thái, hoặc báo sau qua push hay webhook.
- *How does the consumer handle duplicates from the outbox job?* → The relay may publish an event twice after a crash. Each event carries a unique id, and the consumer records processed ids or makes the update idempotent.
  VI: Relay có thể gửi một event hai lần sau khi crash. Mỗi event mang một id duy nhất, và consumer ghi lại các id đã xử lý hoặc làm thao tác cập nhật idempotent.

### unit-test-va-integration-test
- *Why not test everything with an in-memory database like H2?* → H2 behaves differently from MySQL in locking, SQL syntax and isolation, so concurrency bugs can pass in tests and fail in production. Testcontainers runs a real MySQL.
  VI: H2 khác MySQL ở cách khóa, cú pháp SQL và isolation, nên bug về đồng thời có thể qua test nhưng lỗi trên production. Testcontainers chạy một MySQL thật.
- *Why have many unit tests and fewer integration tests?* → Unit tests are fast and point exactly at the broken logic, so they run on every change. Integration tests are slower and broader, so a smaller set covers wiring, queries and configuration.
  VI: Unit test chạy nhanh và chỉ đúng chỗ logic hỏng, nên chạy ở mọi thay đổi. Integration test chậm và rộng hơn, nên một tập nhỏ hơn bao phủ phần kết nối, query và cấu hình.

### kafka
- *Why is ordering guaranteed only within a partition?* → Each partition is an append-only log read in order by one consumer of a group. Different partitions are processed in parallel, so give related events the same key to keep them in one partition.
  VI: Mỗi partition là một log chỉ ghi nối, được một consumer trong nhóm đọc theo thứ tự. Các partition khác nhau được xử lý song song, nên hãy cho các event liên quan cùng key để chúng nằm trong một partition.
- *What is a consumer group and how does it scale?* → Consumers in one group share the partitions, each partition read by exactly one of them, so adding consumers up to the partition count adds parallelism. Separate groups read the same topic independently.
  VI: Các consumer trong một nhóm chia nhau partition, mỗi partition do đúng một consumer đọc, nên thêm consumer tới bằng số partition sẽ tăng mức song song. Các nhóm khác nhau đọc cùng topic một cách độc lập.
- *Why commit the offset after processing?* → Committing first and then crashing loses the message (at-most-once). Committing after processing can redeliver it after a crash (at-least-once), which is safe if the consumer is idempotent.
  VI: Commit trước rồi crash sẽ mất message (at-most-once). Commit sau khi xử lý có thể giao lại message sau crash (at-least-once), vẫn an toàn nếu consumer idempotent.
- *Why is Kafka fast?* → It appends sequentially to disk, relies on the OS page cache, batches and compresses messages, and sends data from file to socket with zero-copy.
  VI: Nó ghi nối tuần tự xuống đĩa, dựa vào page cache của hệ điều hành, gom lô và nén message, và gửi dữ liệu từ file ra socket bằng zero-copy.

### saga-va-outbox
- *Why not use a distributed transaction (two-phase commit) instead of a saga?* → 2PC needs every service and database to support it, holds locks until all agree, and blocks if the coordinator fails. Sagas keep each service independent at the cost of eventual consistency.
  VI: 2PC cần mọi service và DB hỗ trợ, giữ khóa tới khi tất cả đồng ý, và bị treo nếu bên điều phối chết. Saga giữ mỗi service độc lập, đổi lại dữ liệu chỉ nhất quán sau cùng.
- *Choreography or orchestration: how do I choose?* → Choreography (services react to events) suits a few steps with loose coupling. Orchestration (one coordinator calls each step) is easier to follow, monitor and change when the flow is long or has many branches.
  VI: Choreography (service phản ứng với event) hợp với ít bước và liên kết lỏng. Orchestration (một bên điều phối gọi từng bước) dễ theo dõi, giám sát và thay đổi hơn khi luồng dài hoặc nhiều nhánh.
- *What makes a good compensating action?* → It is a new business action that semantically undoes the step, such as cancel a reservation or refund a payment, not a database rollback. It must be idempotent and retryable.
  VI: Đó là một hành động nghiệp vụ mới đảo lại ý nghĩa của bước, như hủy giữ hàng hay hoàn tiền, không phải rollback DB. Nó phải idempotent và retry được.
- *How does the outbox relay publish events?* → A scheduled job or change data capture (for example Debezium reading the binlog) reads unsent outbox rows, publishes them and marks them sent. It can publish twice after a crash, so consumers stay idempotent.
  VI: Một job định kỳ hoặc change data capture (ví dụ Debezium đọc binlog) đọc các dòng outbox chưa gửi, gửi đi rồi đánh dấu đã gửi. Sau crash nó có thể gửi hai lần, nên consumer vẫn phải idempotent.

### spring-transactional
- *Why must I not call an external API inside a long transaction?* → The transaction holds database locks and a connection while waiting on the network, and if it rolls back the external call cannot be undone. Call outside the transaction or use an outbox.
  VI: Transaction giữ khóa DB và connection trong lúc chờ mạng, và nếu nó rollback thì lời gọi ra ngoài không hoàn tác được. Hãy gọi ngoài transaction hoặc dùng outbox.
- *What does readOnly = true actually do?* → It hints that no writes happen: Hibernate skips dirty checking and flush, and some drivers route to a replica. It does not by itself forbid writes in every database.
  VI: Nó gợi ý là không có ghi: Hibernate bỏ qua dirty checking và flush, một số driver chuyển sang replica. Bản thân nó không cấm ghi ở mọi DB.
- *Why do only RuntimeException and Error roll back by default?* → Spring treats checked exceptions as expected business outcomes the caller may handle. Use `rollbackFor` when a checked exception should undo the work.
  VI: Spring coi checked exception là kết quả nghiệp vụ được dự kiến mà bên gọi có thể xử lý. Dùng `rollbackFor` khi một checked exception cần hoàn tác công việc.

### testing-chuan-bi-mot-cau-ngan-phong-khi-bi-hoi
- *What makes a test valuable?* → It fails only when behavior is really broken, runs fast, and says clearly what went wrong. Tests that mirror implementation details break on every refactor and get ignored.
  VI: Nó chỉ thất bại khi hành vi thật sự hỏng, chạy nhanh, và nói rõ cái gì sai. Test bám theo chi tiết cài đặt sẽ vỡ ở mỗi lần refactor và bị lờ đi.
- *Why use Testcontainers instead of mocks for the repository layer?* → Queries, constraints, locking and migrations only show their real behavior on the real database. A container gives that in a test without a shared environment.
  VI: Query, constraint, khóa và migration chỉ lộ hành vi thật trên DB thật. Container cho điều đó ngay trong test mà không cần môi trường dùng chung.
- *How do I review AI-generated tests?* → Check that they assert meaningful behavior, cover edge and failure cases, do not just repeat the implementation, and actually fail when I break the code.
  VI: Kiểm tra chúng có assert hành vi có ý nghĩa, có phủ trường hợp biên và trường hợp lỗi, không chỉ lặp lại phần cài đặt, và thật sự thất bại khi em làm hỏng code.

### distributed-lock-dung-gi-instance-giu-lock-bi-crash-thi-sao
- *Why is try-finally not enough to release a lock?* → If the process is killed or the machine dies, the finally block never runs. Only an expiry (lease) guarantees the lock is eventually freed.
  VI: Nếu process bị kill hoặc máy chết, khối finally không bao giờ chạy. Chỉ có thời hạn (lease) mới đảm bảo lock cuối cùng được nhả.
- *What if the work takes longer than the lease?* → Another worker can take the lock while the first is still running. Renew the lease while working (a heartbeat or watchdog) and check a fencing token or version when writing.
  VI: Worker khác có thể lấy lock trong khi worker đầu vẫn đang chạy. Hãy gia hạn lease trong lúc làm (heartbeat hoặc watchdog) và kiểm tra fencing token hoặc version khi ghi.
- *Why use a unique constraint for the lock table?* → The database guarantees that only one insert for the same key succeeds, even when two instances try at the same instant, so mutual exclusion does not depend on application timing.
  VI: DB đảm bảo chỉ một lệnh insert cho cùng key thành công, kể cả khi hai instance thử cùng một lúc, nên việc loại trừ không phụ thuộc vào thời điểm chạy của ứng dụng.

### idempotency-cho-sqs-message
- *Why do duplicate messages happen at all?* → The broker redelivers when a consumer does not delete or acknowledge in time, for example after a crash or a visibility timeout that expired during slow processing. At-least-once delivery means duplicates are normal.
  VI: Broker giao lại khi consumer không xóa hoặc ack kịp, ví dụ sau crash hoặc khi visibility timeout hết hạn trong lúc xử lý chậm. At-least-once nghĩa là message trùng là chuyện bình thường.
- *Why insert the key in the same transaction as the business update?* → If they were separate, a crash between them would either process without recording the key (duplicate later) or record the key without processing (lost work). One transaction makes both happen or neither.
  VI: Nếu tách riêng, crash giữa hai bước sẽ hoặc xử lý mà chưa ghi key (sau này bị trùng), hoặc ghi key mà chưa xử lý (mất việc). Một transaction đảm bảo cả hai cùng xảy ra hoặc không cái nào.
- *How long do I keep processed keys?* → At least longer than the broker's maximum redelivery window. Old keys can be purged on a schedule or kept with a TTL.
  VI: Ít nhất lâu hơn khoảng thời gian giao lại tối đa của broker. Key cũ có thể dọn theo lịch hoặc giữ kèm TTL.

### transactional-goi-noi-bo-trong-cung-class
- *Why does changing the propagation not fix a self-call?* → The annotation is read only by the proxy. A self-call never reaches the proxy, so no propagation setting is ever applied.
  VI: Annotation chỉ được proxy đọc. Lời gọi nội bộ không bao giờ đi qua proxy, nên không thiết lập propagation nào được áp dụng.
- *How do I confirm a method really runs in a transaction?* → Log `TransactionSynchronizationManager.isActualTransactionActive()` inside it, or turn on transaction debug logging for `org.springframework.transaction`.
  VI: Log `TransactionSynchronizationManager.isActualTransactionActive()` bên trong method, hoặc bật debug log cho `org.springframework.transaction`.
- *What are the ways to fix it?* → Move the method into another bean, use `TransactionTemplate` for programmatic control, or inject the bean's own proxy (self-injection), which works but hides the design problem.
  VI: Chuyển method sang bean khác, dùng `TransactionTemplate` để điều khiển bằng code, hoặc inject proxy của chính bean (self-injection), cách này chạy được nhưng che đi vấn đề thiết kế.

### cau-hoi-ky-thuat-da-luyen-optimistic-va-pessimistic-locking
- *Why is a conditional UPDATE often the best answer for stock?* → `UPDATE stock SET qty = qty - :x WHERE sku_id = :id AND qty >= :x` checks and changes in one atomic statement. If zero rows are updated there was not enough stock, with no read-then-write race and no long lock.
  VI: `UPDATE stock SET qty = qty - :x WHERE sku_id = :id AND qty >= :x` vừa kiểm tra vừa sửa trong một câu lệnh nguyên tử. Không dòng nào được cập nhật nghĩa là không đủ hàng, không có race đọc-rồi-ghi và không khóa lâu.
- *What does the user see when optimistic retries run out?* → A clear business status such as "awaiting stock" or a 409 conflict with a reason, not a generic 500 error.
  VI: Một trạng thái nghiệp vụ rõ ràng như "awaiting stock", hoặc lỗi 409 conflict kèm lý do, không phải lỗi 500 chung chung.
- *Which one causes deadlocks?* → Pessimistic locking, when transactions lock rows in different orders. Optimistic locking takes no locks while reading, so it cannot deadlock on those reads.
  VI: Pessimistic locking, khi các transaction khóa dòng theo thứ tự khác nhau. Optimistic locking không khóa khi đọc, nên không thể deadlock ở những lần đọc đó.

### sqs-va-kafka
- *Why does a standard SQS queue not guarantee order?* → It is spread over many servers for scale and availability, and may deliver messages out of order and occasionally twice. FIFO queues keep order per message group at lower throughput.
  VI: Nó được rải trên nhiều server để scale và sẵn sàng cao, nên có thể giao message sai thứ tự và đôi khi giao hai lần. FIFO queue giữ thứ tự theo message group, đổi lại throughput thấp hơn.
- *What is a visibility timeout in SQS?* → After a consumer receives a message it is hidden from others for that time. If the consumer does not delete it before the timeout, the message becomes visible again and is redelivered.
  VI: Sau khi consumer nhận message, message bị ẩn với các consumer khác trong khoảng thời gian đó. Nếu consumer không xóa trước khi hết hạn, message hiện lại và được giao lại.
- *Why can Kafka replay and SQS cannot?* → Kafka keeps messages for a retention period and each group only moves its offset, so a group can rewind. SQS deletes a message once it is processed.
  VI: Kafka giữ message trong thời gian retention và mỗi nhóm chỉ dịch offset của mình, nên một nhóm có thể tua lại. SQS xóa message ngay khi xử lý xong.

### thiet-ke-inventory-service-chong-ban-vuot
- *Why keep on-hand and reserved as separate numbers?* → Reserved stock is promised to orders not yet shipped. Available = on hand minus reserved, so a cancelled order just releases its reservation and shipping turns a reservation into a real deduction.
  VI: Hàng đang giữ là hàng đã hứa cho đơn chưa giao. Còn bán được = tồn thực tế trừ hàng đang giữ, nên đơn bị hủy chỉ cần nhả phần giữ, còn giao hàng thì biến phần giữ thành lần trừ tồn thật.
- *Why record every stock movement?* → The current number alone cannot explain how it got there. Movements give an audit trail and let me rebuild or reconcile stock when numbers drift.
  VI: Chỉ con số hiện tại thì không giải thích được vì sao ra con số đó. Bảng biến động cho dấu vết audit và cho phép dựng lại hoặc đối soát tồn khi số liệu bị lệch.
- *What happens to reservations that are never paid?* → They get an expiry; a scheduled job releases expired reservations so stock does not stay locked by abandoned orders.
  VI: Chúng có thời hạn; một job định kỳ nhả các phần giữ đã hết hạn để hàng không bị khóa bởi các đơn bị bỏ dở.

### khach-bam-dat-hang-hai-lan
- *Why does the client create the key and not the server?* → Only the client knows that two requests are the same attempt. A key generated by the server for each request would be different every time and could not detect the retry.
  VI: Chỉ client biết hai request là cùng một lần đặt hàng. Key do server sinh cho mỗi request sẽ khác nhau mỗi lần và không phát hiện được lần retry.
- *What if the same key comes with a different body?* → That is a client bug or misuse. Return a 409 or 422 error instead of silently returning the old order, so the mismatch is visible.
  VI: Đó là bug hoặc dùng sai phía client. Trả lỗi 409 hoặc 422 thay vì lặng lẽ trả đơn cũ, để sự không khớp được thấy rõ.
- *Why is disabling the button not enough?* → Network retries, double submits from slow pages, mobile reconnects or scripts can still send the request twice. Only the server can enforce uniqueness.
  VI: Retry của mạng, bấm gửi hai lần trên trang chậm, mobile kết nối lại hay script vẫn có thể gửi request hai lần. Chỉ server mới thực thi được tính duy nhất.

### ai-doc-du-lieu-mysql-an-toan-the-nao
- *Why give the AI APIs instead of direct database access?* → APIs expose only the data and filters intended, apply the user's permissions and are logged. Direct SQL access lets a confused or manipulated model read anything the database user can.
  VI: API chỉ mở đúng dữ liệu và bộ lọc dự định, áp quyền của người dùng và được log. Truy cập SQL trực tiếp cho phép một model bị nhầm hoặc bị thao túng đọc mọi thứ mà user DB đọc được.
- *What is prompt injection and why does it matter here?* → Text in the data or the request can instruct the model to do something else, such as reveal other records. Safety must come from permissions enforced outside the model, not from instructions in the prompt.
  VI: Văn bản trong dữ liệu hoặc request có thể ra lệnh cho model làm việc khác, như tiết lộ bản ghi khác. An toàn phải đến từ phân quyền được thực thi bên ngoài model, không phải từ chỉ dẫn trong prompt.
- *How do I limit sensitive data sent to the model?* → Return only needed fields, mask personal data, keep the model on-premise or under a no-retention agreement, and log what was sent.
  VI: Chỉ trả các field cần, che dữ liệu cá nhân, giữ model on-premise hoặc theo thỏa thuận không lưu dữ liệu, và log những gì đã gửi.

### microservices-mot-buoc-loi-thi-giu-du-lieu-nhat-quan-the-nao
- *Why not one database transaction across services?* → Each service owns its database, and a transaction cannot span them without two-phase commit, which couples services and blocks on failure.
  VI: Mỗi service sở hữu DB riêng, và một transaction không trải qua nhiều DB được nếu không có two-phase commit, thứ làm các service dính chặt nhau và bị treo khi có lỗi.
- *What does reconciliation mean here?* → A periodic job compares the records of the services involved, finds steps that are stuck or mismatched, and fixes them automatically or flags them for a person.
  VI: Một job định kỳ so sánh bản ghi của các service liên quan, tìm các bước bị kẹt hoặc lệch, rồi tự sửa hoặc đánh dấu cho người xử lý.
- *How do I make each step safe to retry?* → Give each operation a unique id, make the receiving service idempotent on that id, and use conditional updates so repeating a step does not apply it twice.
  VI: Gán cho mỗi thao tác một id duy nhất, làm service nhận idempotent theo id đó, và dùng update có điều kiện để lặp lại một bước không áp dụng nó hai lần.

### circular-dependency
- *Why is a circular dependency a design smell and not just a wiring problem?* → It means two classes each need the other's internals, so they cannot be understood, tested or changed alone. Usually one responsibility is split across both and belongs in a third class.
  VI: Nó có nghĩa là hai class cần chi tiết bên trong của nhau, nên không hiểu, test hay sửa riêng từng class được. Thường là một trách nhiệm bị chia ra cả hai, và nó thuộc về một class thứ ba.

### mysql-va-mongodb
- *Why do MongoDB multi-document transactions cost more?* → MongoDB is built around single-document atomicity; a multi-document transaction adds coordination, locks and a time limit, especially across shards. If you need them everywhere, the data is probably relational.
  VI: MongoDB được xây quanh tính nguyên tử trên một document; transaction nhiều document thêm điều phối, khóa và giới hạn thời gian, nhất là khi qua nhiều shard. Nếu chỗ nào cũng cần nó, dữ liệu có lẽ mang tính quan hệ.

### singleton-va-prototype-bean
- *When is prototype scope actually useful?* → For stateful, short-lived helpers such as a builder or a parser holding per-use state, or objects that are not thread-safe. Most services should stay singleton and stateless.
  VI: Cho các helper có trạng thái, sống ngắn như builder hay parser giữ trạng thái theo từng lần dùng, hoặc object không thread-safe. Phần lớn service nên giữ singleton và không trạng thái.

### so-sanh-chuyen-sau-java-va-spring-checked-va-unchecked-exception
- *How do I make a checked exception roll back without changing every method?* → Set `rollbackFor = Exception.class` on the transactional methods or a class-level annotation, or wrap the checked exception into an unchecked domain exception at the boundary.
  VI: Đặt `rollbackFor = Exception.class` trên các method transaction hoặc annotation ở mức class, hoặc bọc checked exception thành exception nghiệp vụ dạng unchecked ở ranh giới.
