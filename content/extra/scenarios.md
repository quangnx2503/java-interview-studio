<!-- Tình huống thực tế for each card, keyed by card id. Four single lines per card: VI problem, EN problem, VI solution, EN solution. Keep them generic (no personal or employer details): this file is public. -->

### hashmap-hoat-dong-the-nao
- **Tình huống:** Một cache `HashMap<Order, Price>` cứ phình ra, và `get` luôn trả null dù vừa `put` xong. Class `Order` có override `equals` nhưng không override `hashCode`.
- **Problem:** A `HashMap<Order, Price>` cache keeps growing, and `get` always returns null right after a `put`. `Order` overrides `equals` but not `hashCode`.
- **Cách xử lý:** Không có `hashCode`, hai order bằng nhau có hash khác nhau nên rơi vào bucket khác, `get` không bao giờ thấy entry cũ và mỗi lần put lại tạo entry mới. Override `hashCode` theo đúng các field dùng trong `equals`, tốt nhất dùng key bất biến như `orderId`.
- **Solution:** Without `hashCode`, equal orders get different hashes and land in different buckets, so `get` never finds the old entry and every put adds a new one. Override `hashCode` from the same fields as `equals`, or better, key the map by an immutable `orderId`.

### hashmap-hashtable-va-concurrenthashmap-khac-gi-nhau
- **Tình huống:** Một service đếm lượt xem sản phẩm bằng `HashMap` dùng chung cho 50 thread. Cuối ngày tổng lượt xem luôn thấp hơn số request trong log.
- **Problem:** A service counts product views in a `HashMap` shared by 50 threads. At the end of the day, the total is always lower than the number of requests in the logs.
- **Cách xử lý:** `HashMap` không an toàn luồng nên các lần cập nhật ghi đè nhau. Đổi sang `ConcurrentHashMap` và dùng `merge(productId, 1L, Long::sum)`, hoặc `computeIfAbsent(id, k -> new LongAdder()).increment()` nếu tải rất cao.
- **Solution:** `HashMap` isn't thread-safe, so updates overwrite each other. Switch to `ConcurrentHashMap` and use `merge(productId, 1L, Long::sum)`, or `computeIfAbsent(id, k -> new LongAdder()).increment()` under very high load.

### tong-quan-collections-list-set-map-queue
- **Tình huống:** Job import kiểm tra trùng mã khách hàng bằng `list.contains(code)` trên 200.000 dòng, và chạy mất gần một giờ.
- **Problem:** An import job checks for duplicate customer codes with `list.contains(code)` over 200,000 rows, and it takes almost an hour.
- **Cách xử lý:** `contains` trên List là O(n), nên cả job là O(n²). Dùng `HashSet` để kiểm tra trùng, mỗi lần là O(1), hoặc `LinkedHashSet` nếu cần giữ thứ tự. Job còn vài giây.
- **Solution:** `contains` on a List is O(n), so the whole job is O(n²). Use a `HashSet` for the duplicate check, which is O(1) per lookup, or a `LinkedHashSet` to keep order. The job drops to seconds.

### arraylist-va-linkedlist
- **Tình huống:** Một đồng nghiệp đổi `ArrayList` sang `LinkedList` cho "nhanh hơn khi thêm phần tử", nhưng API phân trang dùng `list.get(i)` chậm hẳn đi.
- **Problem:** A colleague switched from `ArrayList` to `LinkedList` to make adds faster, but a paging API that calls `list.get(i)` became much slower.
- **Cách xử lý:** `get(i)` trên LinkedList phải đi từng node nên là O(n), trong vòng lặp thành O(n²). Quay lại `ArrayList`: thêm vào cuối vẫn O(1) khấu hao và truy cập theo index O(1).
- **Solution:** `get(i)` on a LinkedList walks node by node, so it's O(n), and O(n²) inside a loop. Go back to `ArrayList`: appending is still amortised O(1) and index access is O(1).

### hashset-linkedhashset-treeset-va-hashmap-linkedhashmap-treem
- **Tình huống:** Màn hình hiển thị danh sách tag người dùng đã chọn, nhưng mỗi lần tải lại thứ tự tag lại khác. Một màn khác cần tìm "đơn gần nhất trước một thời điểm".
- **Problem:** A screen shows the tags a user picked, but their order changes on every reload. Another screen needs "the latest order before a given time".
- **Cách xử lý:** Màn đầu dùng `HashSet` nên không có thứ tự; đổi sang `LinkedHashSet` để giữ thứ tự chọn. Màn sau dùng `TreeMap<Instant, Order>` và gọi `floorEntry(time)` để lấy đơn gần nhất trong O(log n).
- **Solution:** The first screen uses a `HashSet`, which has no order; switch to a `LinkedHashSet` to keep the pick order. For the second, use a `TreeMap<Instant, Order>` and call `floorEntry(time)` to get the latest order in O(log n).

### comparable-va-comparator
- **Tình huống:** Danh sách sản phẩm được cho vào `TreeSet` sắp theo giá, và vài sản phẩm biến mất khỏi kết quả.
- **Problem:** Products are put into a `TreeSet` sorted by price, and some products disappear from the result.
- **Cách xử lý:** `TreeSet` coi `compare == 0` là trùng, nên hai sản phẩm cùng giá bị gộp làm một. Thêm tiêu chí phân định: `Comparator.comparing(Product::getPrice).thenComparing(Product::getId)`.
- **Solution:** A `TreeSet` treats `compare == 0` as a duplicate, so two products with the same price collapse into one. Add a tie-breaker: `Comparator.comparing(Product::getPrice).thenComparing(Product::getId)`.

### concurrentmodificationexception-va-fail-fast
- **Tình huống:** Code xoá các đơn đã hủy trong vòng for-each và ném `ConcurrentModificationException` trên production.
- **Problem:** Code that removes cancelled orders inside a for-each loop throws `ConcurrentModificationException` in production.
- **Cách xử lý:** Sửa list trong lúc duyệt làm lệch `modCount` của iterator. Dùng `orders.removeIf(o -> o.isCancelled())`, hoặc `iterator.remove()`, hoặc lọc ra list mới bằng stream.
- **Solution:** Changing the list during iteration breaks the iterator's `modCount` check. Use `orders.removeIf(o -> o.isCancelled())`, or `iterator.remove()`, or build a new filtered list with a stream.

### collection-bat-bien-list-of-arrays-aslist-unmodifiablelist
- **Tình huống:** Một method trả về `Collections.unmodifiableList(items)` để "an toàn", nhưng bên gọi vẫn thấy danh sách tự thay đổi sau đó.
- **Problem:** A method returns `Collections.unmodifiableList(items)` to be safe, but the caller still sees the list change afterwards.
- **Cách xử lý:** `unmodifiableList` chỉ là view, list gốc bên trong vẫn bị sửa nên view đổi theo. Trả về `List.copyOf(items)` để có bản sao bất biến độc lập.
- **Solution:** `unmodifiableList` is only a view, and the internal list still changes, so the view changes too. Return `List.copyOf(items)` to give an independent immutable copy.

### synchronized-volatile-reentrantlock-va-atomic
- **Tình huống:** Một bộ đếm `private volatile int sent;` tăng bằng `sent++` từ nhiều thread, và số email đã gửi báo cáo luôn thiếu.
- **Problem:** A counter `private volatile int sent;` is incremented with `sent++` from many threads, and the reported number of sent emails is always too low.
- **Cách xử lý:** `volatile` chỉ đảm bảo thấy giá trị mới, còn `sent++` gồm đọc, cộng, ghi nên vẫn mất cập nhật. Đổi sang `AtomicInteger.incrementAndGet()`, hoặc `LongAdder` nếu ghi rất nhiều.
- **Solution:** `volatile` only guarantees visibility, while `sent++` is read, add, write, so updates are still lost. Use `AtomicInteger.incrementAndGet()`, or `LongAdder` under heavy writes.

### thread-pool-va-executorservice
- **Tình huống:** Service dùng `Executors.newFixedThreadPool(10)` để gửi thông báo. Khi bên gửi SMS chậm, bộ nhớ tăng dần rồi service chết vì `OutOfMemoryError`.
- **Problem:** A service uses `Executors.newFixedThreadPool(10)` to send notifications. When the SMS provider slows down, memory grows until the service dies with `OutOfMemoryError`.
- **Cách xử lý:** Pool này có queue không giới hạn nên task dồn lại vô hạn. Tự tạo `ThreadPoolExecutor` với queue có giới hạn, chính sách từ chối rõ ràng (ví dụ `CallerRunsPolicy`), và timeout cho lời gọi SMS.
- **Solution:** That pool has an unbounded queue, so tasks pile up forever. Create a `ThreadPoolExecutor` with a bounded queue, an explicit rejection policy such as `CallerRunsPolicy`, and a timeout on the SMS call.

### completablefuture
- **Tình huống:** Trang chi tiết đơn gọi lần lượt 3 service (khách hàng, kho, giao hàng), mỗi cái 300 ms, nên trang mất gần 1 giây.
- **Problem:** The order detail page calls three services in turn (customer, stock, shipping), 300 ms each, so the page takes almost a second.
- **Cách xử lý:** Ba lời gọi độc lập nên chạy song song bằng `supplyAsync` trên một executor riêng, gom bằng `allOf(...).join()`, và đặt `orTimeout` cho từng cái. Trang còn khoảng 300 ms.
- **Solution:** The three calls are independent, so run them in parallel with `supplyAsync` on a dedicated executor, join with `allOf(...).join()`, and set `orTimeout` on each. The page drops to about 300 ms.

### bo-nho-jvm-va-gc
- **Tình huống:** Sau vài ngày chạy, service chậm dần, GC chạy liên tục, rồi chết vì `OutOfMemoryError: Java heap space`. Khởi động lại thì khỏe vài ngày.
- **Problem:** After a few days, a service gets slower, GC runs constantly, and then it dies with `OutOfMemoryError: Java heap space`. A restart fixes it for a few days.
- **Cách xử lý:** Đó là dấu hiệu rò bộ nhớ. Bật heap dump khi OOM (`-XX:+HeapDumpOnOutOfMemoryError`), mở bằng Eclipse MAT, tìm object chiếm nhiều nhất; thường là một map static hoặc cache không giới hạn. Sửa bằng cache có kích thước tối đa và TTL.
- **Solution:** That's a memory leak. Enable a heap dump on OOM (`-XX:+HeapDumpOnOutOfMemoryError`), open it in Eclipse MAT, and find the biggest retainer; often a static map or an unbounded cache. Fix it with a cache that has a maximum size and a TTL.

### vi-sao-string-bat-bien-immutable
- **Tình huống:** Interviewer hỏi: nếu String sửa được, chuyện gì xảy ra với code kiểm tra quyền truy cập file `if (isAllowed(path)) open(path)`?
- **Problem:** The interviewer asks: if String were mutable, what could happen to access-check code like `if (isAllowed(path)) open(path)`?
- **Cách xử lý:** Một thread khác giữ cùng tham chiếu có thể đổi `path` sau khi kiểm tra và trước khi mở, nên mở được file không được phép. Vì String bất biến, giá trị đã kiểm tra chính là giá trị được dùng.
- **Solution:** Another thread holding the same reference could change `path` after the check and before the open, so a forbidden file gets opened. Because String is immutable, the value you checked is the value you use.

### string-stringbuilder-va-stringbuffer
- **Tình huống:** Job export nối 100.000 dòng CSV bằng `csv += line` và mất vài phút, CPU và GC tăng vọt.
- **Problem:** An export job builds a 100,000-line CSV with `csv += line`, and it takes minutes, with CPU and GC spiking.
- **Cách xử lý:** Mỗi lần `+=` tạo String mới và chép lại toàn bộ, nên tổng là O(n²). Dùng một `StringBuilder` (có thể đặt sẵn dung lượng), hoặc tốt hơn là ghi thẳng ra stream bằng `BufferedWriter`.
- **Solution:** Each `+=` creates a new String and copies everything, so the total is O(n²). Use one `StringBuilder` (optionally pre-sized), or better, write straight to a stream with a `BufferedWriter`.

### checked-va-unchecked-exception
- **Tình huống:** Method lưu đơn ném `IOException` khi upload hóa đơn thất bại, nhưng đơn vẫn được lưu vào DB dù có `@Transactional`.
- **Problem:** A save-order method throws `IOException` when the invoice upload fails, but the order is still saved even though the method is `@Transactional`.
- **Cách xử lý:** Checked exception mặc định không gây rollback. Thêm `rollbackFor = IOException.class`, hoặc bọc thành exception nghiệp vụ unchecked; tốt hơn nữa là upload ngoài transaction.
- **Solution:** Checked exceptions don't trigger a rollback by default. Add `rollbackFor = IOException.class`, or wrap it in an unchecked business exception; better still, do the upload outside the transaction.

### tinh-nang-java-8-den-21-hay-dung
- **Tình huống:** Code xử lý kết quả thanh toán có chuỗi `if (r instanceof Success) ... else if (r instanceof Failed) ...`, và khi thêm trạng thái mới thì quên xử lý ở vài chỗ.
- **Problem:** Payment-result code has a chain of `if (r instanceof Success) ... else if (r instanceof Failed) ...`, and when a new state is added, some places forget to handle it.
- **Cách xử lý:** Mô hình hóa bằng `sealed interface PaymentResult permits Success, Failed, Pending` với các record, rồi dùng `switch` pattern matching. Compiler báo lỗi ở mọi `switch` chưa xử lý trạng thái mới.
- **Solution:** Model it as `sealed interface PaymentResult permits Success, Failed, Pending` with records, then use a pattern-matching `switch`. The compiler flags every `switch` that doesn't handle the new state.

### equals-va-hashcode-contract
- **Tình huống:** Một entity JPA dùng `id` sinh tự động trong `equals` và `hashCode`. Sau khi `save`, entity "biến mất" khỏi `HashSet` đang chứa nó.
- **Problem:** A JPA entity uses its generated `id` in `equals` and `hashCode`. After `save`, the entity "disappears" from the `HashSet` that holds it.
- **Cách xử lý:** Trước khi lưu, id là null; sau khi lưu id có giá trị nên hashCode đổi và set tìm sai bucket. Dùng business key bất biến (ví dụ mã đơn), hoặc cho `hashCode` trả hằng số theo class và `equals` so id khi id khác null.
- **Solution:** Before saving, the id is null; after saving it has a value, so the hashCode changes and the set looks in the wrong bucket. Use an immutable business key such as the order code, or return a constant class-based `hashCode` and compare ids in `equals` only when non-null.

### stream-api
- **Tình huống:** Code dùng `parallelStream()` để gọi API giá cho 1.000 sản phẩm, và các request khác trong app cũng chậm theo.
- **Problem:** Code uses `parallelStream()` to call a price API for 1,000 products, and other requests in the app slow down too.
- **Cách xử lý:** Parallel stream chạy trên `ForkJoinPool` chung, và lời gọi HTTP blocking chiếm hết thread của pool đó. Dùng executor riêng có giới hạn với `CompletableFuture`, hoặc virtual thread cho việc I/O.
- **Solution:** Parallel streams run on the common `ForkJoinPool`, and blocking HTTP calls take all its threads. Use a dedicated, bounded executor with `CompletableFuture`, or virtual threads for I/O.

### threadlocal-va-ro-ri-bo-nho
- **Tình huống:** Filter đặt user hiện tại vào `ThreadLocal`. Thỉnh thoảng một request lại thấy thông tin user của request trước.
- **Problem:** A filter puts the current user in a `ThreadLocal`. Sometimes a request sees the previous request's user.
- **Cách xử lý:** Thread của Tomcat được dùng lại, nên giá trị cũ còn đó nếu không xoá. Luôn gọi `remove()` trong khối `finally` của filter; cách này cũng tránh rò bộ nhớ.
- **Solution:** Tomcat reuses threads, so the old value stays unless it's removed. Always call `remove()` in the filter's `finally` block; that also prevents the memory leak.

### deadlock-trong-java-va-virtual-thread
- **Tình huống:** Hàm chuyển tiền khoá tài khoản nguồn rồi tài khoản đích. Hai lệnh chuyển A→B và B→A chạy cùng lúc thì treo vĩnh viễn.
- **Problem:** A transfer method locks the source account, then the target. Transfers A→B and B→A running at the same time hang forever.
- **Cách xử lý:** Hai thread khoá theo thứ tự ngược nhau nên chờ nhau. Luôn khoá theo một thứ tự cố định, ví dụ theo id nhỏ hơn trước; hoặc dùng `tryLock` có timeout rồi thử lại. Dump thread bằng `jstack` sẽ thấy rõ deadlock.
- **Solution:** The two threads lock in opposite orders, so each waits for the other. Always lock in a fixed order, such as the lower id first, or use `tryLock` with a timeout and retry. A `jstack` thread dump shows the deadlock clearly.

### design-pattern-hay-hoi
- **Tình huống:** Service tính phí ship có một khối `if/else` 300 dòng cho từng hãng vận chuyển, và mỗi lần thêm hãng mới lại sửa class này.
- **Problem:** A shipping-fee service has a 300-line `if/else` for each carrier, and every new carrier means editing this class.
- **Cách xử lý:** Dùng Strategy: interface `ShippingFeeCalculator` với một bean cho mỗi hãng, inject `Map<String, ShippingFeeCalculator>` rồi chọn theo mã hãng. Thêm hãng mới chỉ là thêm một class.
- **Solution:** Use Strategy: a `ShippingFeeCalculator` interface with one bean per carrier, inject a `Map<String, ShippingFeeCalculator>`, and pick by carrier code. A new carrier is just a new class.

### solid
- **Tình huống:** `OrderService` vừa lưu đơn, vừa gửi email, vừa xuất PDF, vừa gọi API kế toán. Unit test cần mock 9 phụ thuộc.
- **Problem:** `OrderService` saves orders, sends emails, renders PDFs and calls the accounting API. Its unit test needs nine mocks.
- **Cách xử lý:** Class vi phạm Single Responsibility. Tách thành các bean nhỏ (`OrderRepository`, `InvoiceRenderer`, `Notifier`), và phát event `OrderPlaced` để email và kế toán tự nghe, nên `OrderService` chỉ còn lo nghiệp vụ đơn hàng.
- **Solution:** It breaks Single Responsibility. Split it into small beans (`OrderRepository`, `InvoiceRenderer`, `Notifier`) and publish an `OrderPlaced` event that email and accounting listen to, so `OrderService` only handles order logic.

### serialization
- **Tình huống:** Sau khi thêm một field vào class được cache trong Redis bằng Java serialization, service mới deploy ném `InvalidClassException` khi đọc cache cũ.
- **Problem:** After adding a field to a class cached in Redis with Java serialization, the new deployment throws `InvalidClassException` reading old cache entries.
- **Cách xử lý:** `serialVersionUID` tự sinh đã đổi theo class. Trước mắt, khai báo `serialVersionUID` cố định hoặc xoá cache; lâu dài, chuyển sang JSON (Jackson) với `FAIL_ON_UNKNOWN_PROPERTIES = false` để thêm field không làm vỡ dữ liệu cũ.
- **Solution:** The generated `serialVersionUID` changed with the class. Short term, declare a fixed `serialVersionUID` or clear the cache; long term, switch to JSON with Jackson and `FAIL_ON_UNKNOWN_PROPERTIES = false`, so new fields don't break old data.

### reflection-la-gi-va-dung-khi-nao
- **Tình huống:** Một util tự viết copy field giữa entity và DTO bằng reflection cho mọi request, và profiler cho thấy nó chiếm 30% CPU.
- **Problem:** A home-made util copies fields between entities and DTOs with reflection on every request, and the profiler shows it uses 30% of the CPU.
- **Cách xử lý:** Reflection chậm và bỏ qua kiểm tra lúc compile. Dùng MapStruct để sinh code mapping lúc compile, hoặc ít nhất cache `Field`/`Method` thay vì tra lại mỗi lần.
- **Solution:** Reflection is slow and skips compile-time checks. Use MapStruct to generate the mapping code at compile time, or at least cache the `Field` and `Method` objects instead of looking them up each time.

### annotation-hoat-dong-the-nao
- **Tình huống:** Team tự tạo annotation `@Audited` để ghi log thao tác, nhưng aspect không bao giờ chạy.
- **Problem:** The team created an `@Audited` annotation to log actions, but the aspect never runs.
- **Cách xử lý:** Annotation thiếu `@Retention(RetentionPolicy.RUNTIME)` nên lúc chạy không còn. Thêm retention RUNTIME và `@Target(METHOD)`, và nhớ method phải được gọi qua proxy (không phải gọi nội bộ).
- **Solution:** The annotation lacks `@Retention(RetentionPolicy.RUNTIME)`, so it's gone at runtime. Add RUNTIME retention and `@Target(METHOD)`, and remember the method must be called through the proxy, not from inside the same class.

### generics-va-type-erasure
- **Tình huống:** Code đọc JSON bằng `mapper.readValue(json, List.class)` rồi ép kiểu thành `List<Order>`, và ném `ClassCastException` khi lấy phần tử.
- **Problem:** Code reads JSON with `mapper.readValue(json, List.class)`, casts it to `List<Order>`, and throws `ClassCastException` when reading an element.
- **Cách xử lý:** Do type erasure, Jackson không biết kiểu phần tử nên tạo `LinkedHashMap`. Truyền kiểu đầy đủ bằng `new TypeReference<List<Order>>() {}`.
- **Solution:** Because of type erasure, Jackson doesn't know the element type, so it builds `LinkedHashMap`s. Pass the full type with `new TypeReference<List<Order>>() {}`.

### classloader-va-qua-trinh-nap-lop
- **Tình huống:** App chạy tốt trên máy dev nhưng trên server ném `NoSuchMethodError` khi gọi một thư viện JSON.
- **Problem:** The app works on a dev machine but throws `NoSuchMethodError` on the server when calling a JSON library.
- **Cách xử lý:** Thường là hai version của cùng thư viện trên classpath, và class loader nạp bản cũ hơn. Chạy `mvn dependency:tree` để tìm xung đột, rồi cố định version bằng `dependencyManagement` hoặc loại bản thừa bằng `exclusion`.
- **Solution:** Usually two versions of the same library are on the classpath, and the class loader picks the older one. Run `mvn dependency:tree` to find the conflict, then pin the version with `dependencyManagement` or drop the extra one with an `exclusion`.

### java-memory-model-va-happens-before
- **Tình huống:** Một thread nền nạp cấu hình vào biến `config` rồi đặt `ready = true`. Thread khác thấy `ready` là true nhưng đọc `config` vẫn null.
- **Problem:** A background thread loads `config`, then sets `ready = true`. Another thread sees `ready` as true but still reads `config` as null.
- **Cách xử lý:** Không có quan hệ happens-before nên lệnh ghi có thể bị đảo thứ tự hoặc chưa được thấy. Khai báo `ready` là `volatile` (ghi volatile làm mọi ghi trước đó được thấy), hoặc gói `config` trong `AtomicReference`.
- **Solution:** There's no happens-before relation, so the writes can be reordered or not yet visible. Make `ready` `volatile` (a volatile write publishes all earlier writes), or hold `config` in an `AtomicReference`.

### ioc-va-dependency-injection
- **Tình huống:** Unit test cho `PaymentService` phải khởi động cả Spring context vì service dùng `@Autowired` trên field, và test mất 20 giây.
- **Problem:** The unit test for `PaymentService` has to start the whole Spring context because the service uses field `@Autowired`, and the test takes 20 seconds.
- **Cách xử lý:** Chuyển sang constructor injection với field `final`. Khi đó test chỉ cần `new PaymentService(mockGateway, mockRepo)`, không cần Spring, chạy trong mili giây.
- **Solution:** Switch to constructor injection with `final` fields. Then the test is just `new PaymentService(mockGateway, mockRepo)`, with no Spring, and runs in milliseconds.

### bean-scope-va-singleton-co-thread-safe-khong
- **Tình huống:** Một service singleton lưu `private Order currentOrder;` để các method dùng chung. Khi tải cao, khách thấy đơn của người khác.
- **Problem:** A singleton service stores `private Order currentOrder;` for its methods to share. Under load, customers see other people's orders.
- **Cách xử lý:** Singleton được mọi request dùng chung nên field đó bị các thread ghi đè. Bỏ field trạng thái, truyền order qua tham số method; service phải không trạng thái.
- **Solution:** A singleton is shared by all requests, so threads overwrite that field. Remove the state field and pass the order as a method parameter; the service must be stateless.

### bean-lifecycle
- **Tình huống:** Một bean gọi method `@Transactional` của chính nó trong `@PostConstruct` để nạp dữ liệu mẫu, nhưng dữ liệu không được lưu.
- **Problem:** A bean calls its own `@Transactional` method in `@PostConstruct` to load seed data, but the data isn't saved.
- **Cách xử lý:** Lúc `@PostConstruct` chạy, proxy transaction chưa bao quanh lời gọi, nên không có transaction. Chuyển việc nạp sang listener của `ApplicationReadyEvent` ở một bean khác.
- **Solution:** When `@PostConstruct` runs, the transaction proxy isn't around the call, so there's no transaction. Move the loading into an `ApplicationReadyEvent` listener in another bean.

### auto-configuration-hoat-dong-the-nao
- **Tình huống:** Team tự khai báo một bean `DataSource`, và từ đó các property `spring.datasource.hikari.*` không còn tác dụng.
- **Problem:** The team declared its own `DataSource` bean, and since then the `spring.datasource.hikari.*` properties have no effect.
- **Cách xử lý:** Auto-configuration lùi lại vì `@ConditionalOnMissingBean`, nên bean tự tạo không đọc các property đó. Hoặc bỏ bean tự tạo, hoặc bind property vào bằng `@ConfigurationProperties("spring.datasource.hikari")`. Dùng `--debug` để xem báo cáo điều kiện.
- **Solution:** The auto-configuration backs off because of `@ConditionalOnMissingBean`, so your bean doesn't read those properties. Either remove your bean or bind the properties with `@ConfigurationProperties("spring.datasource.hikari")`. Run with `--debug` to see the conditions report.

### transactional-propagation-va-isolation
- **Tình huống:** Khi duyệt đơn thất bại, team muốn vẫn lưu lại log lỗi vào bảng audit, nhưng log bị rollback cùng giao dịch chính.
- **Problem:** When approving an order fails, the team wants to keep an error record in the audit table, but the record is rolled back with the main transaction.
- **Cách xử lý:** Đặt method ghi audit ở một bean riêng với `@Transactional(propagation = REQUIRES_NEW)`, để nó commit độc lập với transaction ngoài. Chú ý nó dùng thêm một connection.
- **Solution:** Put the audit write in a separate bean with `@Transactional(propagation = REQUIRES_NEW)`, so it commits independently of the outer transaction. Note that it uses a second connection.

### aop-va-proxy
- **Tình huống:** Annotation `@Cacheable` đặt trên method `getPrice()`, nhưng khi `getProductPage()` trong cùng class gọi nó thì cache không bao giờ có tác dụng.
- **Problem:** `@Cacheable` is on `getPrice()`, but when `getProductPage()` in the same class calls it, the cache never works.
- **Cách xử lý:** Lời gọi nội bộ dùng `this`, không đi qua proxy, nên aspect không chạy. Chuyển `getPrice()` sang một bean khác và inject bean đó vào.
- **Solution:** The internal call goes through `this`, not the proxy, so the aspect doesn't run. Move `getPrice()` into another bean and inject it.

### n-1-query-trong-jpa-hibernate
- **Tình huống:** API danh sách 50 đơn hàng chạy 51 query: một query lấy đơn, và một query cho từng đơn để lấy khách hàng.
- **Problem:** An API listing 50 orders runs 51 queries: one for the orders, and one per order to load its customer.
- **Cách xử lý:** Đây là N+1 vì quan hệ lazy được truy cập trong vòng lặp. Dùng `join fetch` hoặc `@EntityGraph(attributePaths = "customer")` cho query này, hoặc trả DTO bằng projection. Bật log SQL hoặc thống kê Hibernate để phát hiện sớm.
- **Solution:** That's N+1, because a lazy association is touched in a loop. Use `join fetch` or `@EntityGraph(attributePaths = "customer")` for this query, or return a DTO projection. Turn on SQL logging or Hibernate statistics to catch it early.

### xu-ly-loi-tap-trung
- **Tình huống:** Khi không tìm thấy đơn, API trả 500 kèm stack trace và câu SQL ra ngoài cho client.
- **Problem:** When an order isn't found, the API returns 500 with a stack trace and the SQL statement to the client.
- **Cách xử lý:** Ném `OrderNotFoundException` và xử lý trong `@RestControllerAdvice`, trả 404 với mã lỗi ổn định và correlation id. Một handler dự phòng cho `Exception` trả 500 với thông điệp chung, chi tiết chỉ ghi vào log.
- **Solution:** Throw `OrderNotFoundException` and handle it in a `@RestControllerAdvice` that returns 404 with a stable error code and a correlation id. A fallback handler for `Exception` returns 500 with a generic message, and the details go only to the logs.

### spring-security-voi-jwt
- **Tình huống:** Một nhân viên nghỉ việc nhưng token JWT của họ còn hạn 7 ngày, và vẫn gọi được API.
- **Problem:** An employee leaves, but their JWT is valid for seven more days and still works on the API.
- **Cách xử lý:** JWT không trạng thái nên không thu hồi được ngay. Dùng access token sống ngắn (5–15 phút) kèm refresh token lưu ở server để thu hồi được; cần thu hồi gấp thì thêm danh sách chặn theo `jti` trong Redis.
- **Solution:** A JWT is stateless, so it can't be revoked instantly. Use short-lived access tokens (5–15 minutes) with refresh tokens stored on the server, which you can revoke; for urgent cases add a deny list by `jti` in Redis.

### cau-hinh-theo-moi-truong
- **Tình huống:** Mật khẩu DB production bị commit vào `application-prod.yml` trên git.
- **Problem:** The production database password was committed to `application-prod.yml` in git.
- **Cách xử lý:** Đổi mật khẩu ngay, vì lịch sử git vẫn còn nó. Sau đó để `${DB_PASSWORD}` trong file cấu hình và truyền giá trị qua biến môi trường hoặc secret manager lúc deploy; thêm công cụ quét secret vào CI.
- **Solution:** Rotate the password immediately, because git history still has it. Then put `${DB_PASSWORD}` in the config and supply it through an environment variable or a secret manager at deploy time, and add secret scanning to CI.

### circular-dependency
- **Tình huống:** Sau khi `OrderService` inject `InvoiceService` và ngược lại, app không khởi động được với lỗi "The dependencies of some of the beans form a cycle".
- **Problem:** After `OrderService` injects `InvoiceService` and vice versa, the app fails to start with "The dependencies of some of the beans form a cycle".
- **Cách xử lý:** Tách phần logic cả hai cùng cần ra một bean thứ ba, hoặc cho `OrderService` phát event để `InvoiceService` nghe thay vì gọi trực tiếp. `@Lazy` chỉ là cách che tạm.
- **Solution:** Extract the logic both need into a third bean, or have `OrderService` publish an event that `InvoiceService` listens to instead of calling it. `@Lazy` only hides the problem.

### luong-request-trong-spring-mvc
- **Tình huống:** Cần ghi thời gian xử lý của mọi API và chặn request thiếu header `X-Tenant-Id`, mà không sửa từng controller.
- **Problem:** You need to log the processing time of every API and reject requests missing the `X-Tenant-Id` header, without editing each controller.
- **Cách xử lý:** Viết một `HandlerInterceptor`: `preHandle` kiểm tra header và ghi thời điểm bắt đầu, `afterCompletion` ghi thời gian xử lý. Đăng ký nó qua `WebMvcConfigurer.addInterceptors`.
- **Solution:** Write a `HandlerInterceptor`: `preHandle` checks the header and records the start time, and `afterCompletion` logs the duration. Register it with `WebMvcConfigurer.addInterceptors`.

### spring-boot-khoi-dong-the-nao
- **Tình huống:** Service mất 90 giây để khởi động, nên mỗi lần scale hay deploy đều chậm.
- **Problem:** A service takes 90 seconds to start, so every scale-out or deploy is slow.
- **Cách xử lý:** Đo trước bằng `ApplicationStartup` (`BufferingApplicationStartup`) hoặc actuator `/startup` để tìm bean chậm. Thường là việc nặng trong `@PostConstruct` hay nạp cache lúc khởi động; chuyển chúng sang chạy nền sau `ApplicationReadyEvent`, tắt auto-configuration không dùng, cân nhắc lazy init.
- **Solution:** Measure first with `ApplicationStartup` (`BufferingApplicationStartup`) or the actuator `/startup` endpoint to find slow beans. Often it's heavy work in `@PostConstruct` or cache warm-up; move it to the background after `ApplicationReadyEvent`, drop unused auto-configuration, and consider lazy init.

### vong-doi-entity-jpa-lazy-loading-va-dirty-checking
- **Tình huống:** Một method chỉ đọc đơn để tính báo cáo, nhưng log cho thấy Hibernate chạy câu UPDATE cuối transaction.
- **Problem:** A method only reads orders to build a report, but the logs show Hibernate running an UPDATE at the end of the transaction.
- **Cách xử lý:** Code đã vô tình sửa field của entity đang được quản lý (ví dụ làm tròn số tiền), và dirty checking tự ghi lại. Tính toán trên DTO hoặc bản sao, và đánh dấu `@Transactional(readOnly = true)` để Hibernate bỏ qua flush.
- **Solution:** The code accidentally changed a field on a managed entity (for example rounding an amount), and dirty checking wrote it back. Compute on a DTO or a copy, and mark the method `@Transactional(readOnly = true)` so Hibernate skips the flush.

### hibernate-cache-l1-va-l2
- **Tình huống:** Bật L2 cache cho entity `Product`, nhưng sau khi một job SQL thuần cập nhật giá, app vẫn hiện giá cũ.
- **Problem:** L2 cache is enabled for `Product`, but after a plain SQL job updates prices, the app still shows the old prices.
- **Cách xử lý:** L2 cache chỉ biết các thay đổi đi qua Hibernate. Cho job cập nhật qua Hibernate, hoặc gọi `sessionFactory.getCache().evict(Product.class)` sau job, và đặt thời gian hết hạn cho region. Chỉ cache dữ liệu đọc nhiều, ít sửa.
- **Solution:** The L2 cache only knows about changes made through Hibernate. Run the job through Hibernate, or call `sessionFactory.getCache().evict(Product.class)` after it, and set an expiry on the region. Only cache read-mostly data.

### bean-validation
- **Tình huống:** API tạo đơn có `@Valid` trên request, nhưng danh sách dòng hàng bên trong có số lượng âm vẫn lọt qua.
- **Problem:** The create-order API has `@Valid` on the request, but order lines with negative quantities still get through.
- **Cách xử lý:** Validation không tự đi sâu vào phần tử của list. Đặt `@Valid` trên field danh sách (`List<@Valid Line> lines`) và `@Positive` trên `qty`.
- **Solution:** Validation doesn't cascade into list elements by itself. Put `@Valid` on the list field (`List<@Valid Line> lines`) and `@Positive` on `qty`.

### hashmap-hashtable-concurrenthashmap
- **Tình huống:** Code dùng `ConcurrentHashMap` nhưng vẫn tạo hai kết nối cho cùng một khách hàng: `if (!map.containsKey(id)) map.put(id, connect(id));`.
- **Problem:** Code uses `ConcurrentHashMap` but still opens two connections for the same customer: `if (!map.containsKey(id)) map.put(id, connect(id));`.
- **Cách xử lý:** Kiểm tra rồi put là hai bước, hai thread có thể cùng vượt qua bước kiểm tra. Dùng `map.computeIfAbsent(id, this::connect)` để tạo đúng một lần.
- **Solution:** Check-then-put is two steps, so two threads can both pass the check. Use `map.computeIfAbsent(id, this::connect)` to create it exactly once.

### synchronized-volatile-reentrantlock-atomicinteger
- **Tình huống:** Hàm đồng bộ dữ liệu dùng `synchronized` và đôi khi treo rất lâu khi API bên ngoài chậm, làm mọi thread khác chờ theo.
- **Problem:** A sync method uses `synchronized` and sometimes hangs for a long time when an external API is slow, making every other thread wait.
- **Cách xử lý:** `synchronized` chờ vô hạn. Dùng `ReentrantLock.tryLock(2, SECONDS)` để bỏ qua hoặc thử lại khi không lấy được lock, đặt timeout cho API, và không gọi mạng khi đang giữ lock.
- **Solution:** `synchronized` waits forever. Use `ReentrantLock.tryLock(2, SECONDS)` to skip or retry when the lock isn't free, set a timeout on the API, and don't make network calls while holding a lock.

### spring-transactional-required-requires-new-nested
- **Tình huống:** Method bên trong (REQUIRED) ném lỗi, method bên ngoài bắt lỗi và tiếp tục, nhưng cuối cùng lại nhận `UnexpectedRollbackException`.
- **Problem:** The inner REQUIRED method throws, the outer method catches it and carries on, but at the end it gets `UnexpectedRollbackException`.
- **Cách xử lý:** Hai method dùng chung transaction, và lỗi bên trong đã đánh dấu nó rollback-only. Nếu bước bên trong được phép thất bại riêng, dùng `REQUIRES_NEW` hoặc `NESTED`; nếu không, để lỗi lan ra ngoài.
- **Solution:** Both methods share one transaction, and the inner failure marked it rollback-only. If the inner step may fail on its own, use `REQUIRES_NEW` or `NESTED`; otherwise let the exception propagate.

### jdk-dynamic-proxy-va-cglib
- **Tình huống:** Sau khi đánh dấu class service là `final` (hoặc viết bằng Kotlin), `@Transactional` không còn tác dụng.
- **Problem:** After marking a service class `final` (or writing it in Kotlin), `@Transactional` stops working.
- **Cách xử lý:** CGLIB tạo proxy bằng class con, nên không làm được với class hay method final. Bỏ `final`; với Kotlin thì dùng plugin `kotlin-spring` (all-open).
- **Solution:** CGLIB builds the proxy as a subclass, so it can't handle final classes or methods. Remove `final`; in Kotlin, use the `kotlin-spring` (all-open) plugin.

### singleton-va-prototype-bean
- **Tình huống:** Một bean prototype `ReportBuilder` giữ trạng thái được inject vào service singleton, và các báo cáo bị lẫn dữ liệu của nhau.
- **Problem:** A stateful prototype bean `ReportBuilder` is injected into a singleton service, and reports get mixed up with each other's data.
- **Cách xử lý:** Prototype chỉ được tạo một lần lúc dựng singleton, nên mọi request dùng chung một builder. Inject `ObjectProvider<ReportBuilder>` và gọi `getObject()` mỗi lần cần.
- **Solution:** The prototype is created once when the singleton is built, so every request shares one builder. Inject `ObjectProvider<ReportBuilder>` and call `getObject()` each time.

### so-sanh-chuyen-sau-java-va-spring-checked-va-unchecked-exception
- **Tình huống:** Team quy định mọi lỗi nghiệp vụ phải là checked exception, và các method transaction lưu dữ liệu dở dang khi gặp lỗi.
- **Problem:** The team rule says every business error is a checked exception, and transactional methods leave half-saved data when they fail.
- **Cách xử lý:** Checked exception mặc định không rollback. Hoặc đổi lỗi nghiệp vụ thành unchecked (kế thừa `RuntimeException`), hoặc đặt `rollbackFor = Exception.class` ở mức class.
- **Solution:** Checked exceptions don't roll back by default. Either make business errors unchecked (extend `RuntimeException`), or set `rollbackFor = Exception.class` at the class level.

### index-trong-mysql-hoat-dong-the-nao
- **Tình huống:** Query `SELECT * FROM orders WHERE customer_email = ?` mất 3 giây trên bảng 5 triệu dòng.
- **Problem:** `SELECT * FROM orders WHERE customer_email = ?` takes 3 seconds on a 5-million-row table.
- **Cách xử lý:** Chạy `EXPLAIN`: `type = ALL` nghĩa là quét cả bảng. Thêm index trên `customer_email`; nếu chỉ cần vài cột, làm covering index để khỏi quay lại bảng. Query còn vài mili giây.
- **Solution:** Run `EXPLAIN`: `type = ALL` means a full table scan. Add an index on `customer_email`; if you only need a few columns, make it a covering index so there's no lookup back to the table. The query drops to milliseconds.

### composite-index-va-quy-tac-leftmost-prefix
- **Tình huống:** Đã có index `(status, created_at)`, nhưng query `WHERE created_at > ? ORDER BY created_at` vẫn quét cả bảng.
- **Problem:** There's an index on `(status, created_at)`, but `WHERE created_at > ? ORDER BY created_at` still scans the whole table.
- **Cách xử lý:** Index chỉ dùng được từ cột bên trái, mà query không lọc `status`. Thêm điều kiện `status` nếu đúng nghiệp vụ, hoặc tạo index riêng bắt đầu bằng `created_at`.
- **Solution:** An index can only be used from its leftmost column, and the query doesn't filter on `status`. Add a `status` condition if the business allows, or create a separate index starting with `created_at`.

### isolation-level-va-cac-hien-tuong-doc
- **Tình huống:** Báo cáo cuối ngày cộng tổng doanh thu từng cửa hàng trong lúc đơn mới vẫn được tạo, và tổng các dòng không khớp với tổng chung.
- **Problem:** The end-of-day report sums revenue per store while new orders keep coming in, and the per-store totals don't add up to the grand total.
- **Cách xử lý:** Các query trong báo cáo đọc ở các thời điểm khác nhau. Chạy tất cả trong một transaction chỉ đọc ở mức REPEATABLE READ để cùng một snapshot, hoặc chạy báo cáo trên read replica theo một mốc thời gian cố định.
- **Solution:** The report's queries read at different moments. Run them all in one read-only transaction under REPEATABLE READ so they share one snapshot, or run the report on a read replica against a fixed cut-off time.

### deadlock-trong-db-xu-ly-the-nao
- **Tình huống:** Log thỉnh thoảng có lỗi "Deadlock found when trying to get lock" khi hai đơn cùng chứa các mặt hàng A và B được xác nhận cùng lúc.
- **Problem:** The logs sometimes show "Deadlock found when trying to get lock" when two orders containing items A and B are confirmed at the same time.
- **Cách xử lý:** Hai transaction khoá các dòng tồn kho theo thứ tự khác nhau. Sắp các dòng hàng theo mã sản phẩm trước khi khoá, giữ transaction ngắn, và retry transaction bị rollback vài lần. Xem chi tiết bằng `SHOW ENGINE INNODB STATUS`.
- **Solution:** The two transactions lock stock rows in different orders. Sort order lines by product id before locking, keep transactions short, and retry the rolled-back transaction a few times. Check the details with `SHOW ENGINE INNODB STATUS`.

### phan-trang-bang-lon
- **Tình huống:** Màn lịch sử giao dịch tải trang đầu nhanh, nhưng tới trang 10.000 thì mất hơn 10 giây.
- **Problem:** The transaction history screen loads the first page fast, but page 10,000 takes over 10 seconds.
- **Cách xử lý:** `OFFSET` lớn buộc DB đọc rồi bỏ qua mọi dòng phía trước. Chuyển sang keyset: `WHERE id < :lastId ORDER BY id DESC LIMIT 20`, client gửi id cuối của trang trước. Mọi trang đều nhanh như nhau.
- **Solution:** A large `OFFSET` makes the database read and skip every earlier row. Switch to keyset pagination: `WHERE id < :lastId ORDER BY id DESC LIMIT 20`, with the client sending the last id of the previous page. Every page is equally fast.

### khi-nao-dung-mongodb-thay-mysql
- **Tình huống:** Một catalog sản phẩm có thuộc tính khác hẳn nhau theo loại (điện thoại, áo, sách), và bảng MySQL đã có hơn 80 cột phần lớn để trống.
- **Problem:** A product catalog has very different attributes per type (phones, shirts, books), and the MySQL table has over 80 columns, mostly empty.
- **Cách xử lý:** Dữ liệu có hình dạng linh hoạt và luôn được đọc trọn một sản phẩm, nên hợp với document MongoDB. Hoặc, nếu muốn ở lại MySQL, giữ các cột chung và đưa thuộc tính riêng vào một cột JSON. Đơn hàng và tồn kho vẫn ở DB quan hệ.
- **Solution:** The data has a flexible shape and is always read as a whole product, so it fits a MongoDB document. Or, to stay on MySQL, keep the common columns and put the type-specific attributes in a JSON column. Orders and stock stay in the relational database.

### cache-voi-redis
- **Tình huống:** Lúc 0 giờ, hàng nghìn key cache cùng hết hạn, và DB bị dồn request tới mức chậm hẳn.
- **Problem:** At midnight, thousands of cache keys expire together, and the database gets so many requests it slows to a crawl.
- **Cách xử lý:** Đây là cache avalanche. Cộng thêm độ lệch ngẫu nhiên vào TTL (ví dụ 1 giờ ± 10 phút), dùng lock để chỉ một request nạp lại key nóng, và làm mới trước các key quan trọng.
- **Solution:** That's a cache avalanche. Add random jitter to the TTL (say one hour ± 10 minutes), use a lock so only one request reloads a hot key, and refresh important keys ahead of time.

### distributed-lock-bang-redis
- **Tình huống:** Job gửi email nhắc thanh toán chạy trên 3 instance theo lịch, và khách nhận 3 email giống nhau.
- **Problem:** A scheduled payment-reminder job runs on three instances, and customers get three identical emails.
- **Cách xử lý:** Mỗi instance chạy job riêng. Lấy lock Redis (`SET job:reminder <id> NX PX 300000`) hoặc dùng ShedLock, để chỉ một instance chạy mỗi lần; thêm cờ "đã gửi" theo từng khách để retry không gửi trùng.
- **Solution:** Each instance runs its own copy. Take a Redis lock (`SET job:reminder <id> NX PX 300000`) or use ShedLock, so only one instance runs each time, and keep a per-customer "sent" flag so retries don't send twice.

### acid-va-mvcc
- **Tình huống:** Chuyển tiền gồm trừ ví A và cộng ví B. Server chết giữa hai lệnh, và tiền của A bị trừ mà B không nhận được.
- **Problem:** A transfer debits wallet A and credits wallet B. The server dies between the two statements, and A loses money that B never receives.
- **Cách xử lý:** Hai lệnh phải nằm trong một transaction để có tính nguyên tử: hoặc cả hai, hoặc không cái nào. Thêm ràng buộc `balance >= 0` để DB chặn số dư âm, và ghi một bản ghi giao dịch để đối soát.
- **Solution:** Both statements must be in one transaction for atomicity: both happen or neither does. Add a `balance >= 0` constraint so the database blocks negative balances, and write a transaction record for reconciliation.

### replication-va-sharding
- **Tình huống:** Sau khi chuyển các query đọc sang read replica, người dùng vừa đổi địa chỉ xong tải lại trang vẫn thấy địa chỉ cũ.
- **Problem:** After moving reads to a read replica, a user who just changed their address reloads the page and still sees the old one.
- **Cách xử lý:** Replica bị trễ so với primary (replication lag). Với dữ liệu người dùng vừa ghi, đọc từ primary trong một khoảng ngắn (read-your-writes), còn báo cáo và danh sách chung thì vẫn đọc từ replica. Theo dõi chỉ số lag.
- **Solution:** The replica lags behind the primary. For data the user just wrote, read from the primary for a short window (read-your-writes), and keep reports and shared lists on the replica. Monitor the lag.

### cap-va-pacelc
- **Tình huống:** Hệ thống chạy ở hai vùng. Khi đường mạng giữa hai vùng đứt, phải chọn: vẫn cho đặt hàng ở cả hai vùng, hay chặn lại?
- **Problem:** A system runs in two regions. When the link between them breaks, you must choose: keep taking orders in both regions, or block them?
- **Cách xử lý:** Đó là chọn giữa A và C khi có phân vùng mạng. Với giỏ hàng, chọn sẵn sàng và gộp lại sau; với trừ tồn kho hay thanh toán, chọn nhất quán: chỉ một vùng được ghi, vùng kia báo lỗi hoặc chờ.
- **Solution:** That's choosing between availability and consistency during a partition. For a shopping cart, choose availability and merge later; for stock deduction or payments, choose consistency: only one region writes, and the other fails or waits.

### rate-limiting
- **Tình huống:** Một đối tác gọi API tra cứu đơn 2.000 lần mỗi giây do lỗi vòng lặp bên họ, và làm chậm mọi khách hàng khác.
- **Problem:** A partner calls the order lookup API 2,000 times a second because of a loop bug on their side, slowing down every other customer.
- **Cách xử lý:** Đặt rate limit theo API key, ví dụ token bucket 50 request/giây ở gateway hoặc bằng Redis, trả 429 kèm `Retry-After`. Mỗi đối tác có hạn mức riêng nên không ảnh hưởng nhau.
- **Solution:** Add a rate limit per API key, for example a token bucket of 50 requests per second at the gateway or in Redis, returning 429 with `Retry-After`. Each partner has its own quota, so they can't affect each other.

### cqrs-va-event-sourcing
- **Tình huống:** Màn hình dashboard đơn hàng join 7 bảng và làm chậm cả các thao tác ghi đơn mới.
- **Problem:** The order dashboard joins seven tables and slows down even the writes for new orders.
- **Cách xử lý:** Tách mô hình đọc khỏi mô hình ghi (CQRS): khi đơn thay đổi, phát event để cập nhật một bảng hoặc index chỉ dành cho dashboard, đã được làm phẳng. Dashboard đọc nhanh, đổi lại có độ trễ vài giây.
- **Solution:** Separate the read model from the write model (CQRS): when an order changes, publish an event that updates a flattened table or search index built just for the dashboard. The dashboard reads fast, at the cost of a few seconds of delay.

### service-discovery-va-load-balancing
- **Tình huống:** Khi deploy bản mới, khoảng 1 phút đầu nhiều request bị lỗi 502 vì load balancer đã gửi traffic tới instance chưa sẵn sàng.
- **Problem:** On each deploy, many requests fail with 502 for the first minute because the load balancer sends traffic to instances that aren't ready.
- **Cách xử lý:** Dùng readiness check thật (actuator `/actuator/health/readiness`, kiểm tra DB và cache), để chỉ nhận traffic khi sẵn sàng. Bật graceful shutdown (`server.shutdown=graceful`) để instance cũ xử lý xong request đang chạy rồi mới tắt.
- **Solution:** Use a real readiness check (actuator `/actuator/health/readiness`, checking the database and cache), so an instance only gets traffic when it's ready. Enable graceful shutdown (`server.shutdown=graceful`) so old instances finish in-flight requests before stopping.

### oauth2-va-openid-connect
- **Tình huống:** Một app di động muốn cho người dùng đăng nhập bằng tài khoản công ty và gọi API thay mặt họ, mà không giữ mật khẩu.
- **Problem:** A mobile app wants users to sign in with their company account and call APIs on their behalf, without holding their password.
- **Cách xử lý:** Dùng OpenID Connect với Authorization Code flow kèm PKCE: app chuyển người dùng sang trang đăng nhập của identity provider, nhận ID token để biết họ là ai và access token có scope để gọi API. API chỉ kiểm tra access token.
- **Solution:** Use OpenID Connect with the Authorization Code flow plus PKCE: the app sends the user to the identity provider's login page and gets an ID token to know who they are, and a scoped access token to call APIs. The API only validates the access token.

### thiet-ke-rest-api-tot
- **Tình huống:** Mobile app gọi `POST /orders` khi mạng chập chờn, tự retry, và khách bị tạo hai đơn.
- **Problem:** A mobile app calls `POST /orders` on a flaky network, retries automatically, and the customer ends up with two orders.
- **Cách xử lý:** POST không idempotent. Client gửi header `Idempotency-Key` duy nhất cho mỗi lần đặt hàng; server lưu key với kết quả lần đầu và trả lại đúng kết quả đó khi gặp key trùng.
- **Solution:** POST isn't idempotent. The client sends a unique `Idempotency-Key` header per order attempt; the server stores the key with the first result and returns that same result for a repeated key.

### bao-mat-luong-du-lieu-secure-data-flow
- **Tình huống:** Một ô tìm kiếm nối chuỗi trực tiếp vào SQL, và ai đó nhập `' OR '1'='1` thì thấy toàn bộ danh sách khách hàng.
- **Problem:** A search box concatenates input straight into SQL, and someone types `' OR '1'='1` and sees the whole customer list.
- **Cách xử lý:** Đó là SQL injection. Dùng query có tham số (`PreparedStatement`, `@Query` với `:param`), validate đầu vào, và cho user DB của app chỉ có quyền tối thiểu. Kiểm tra lại các chỗ khác cũng nối chuỗi.
- **Solution:** That's SQL injection. Use parameterised queries (`PreparedStatement`, or `@Query` with `:param`), validate input, and give the app's database user minimal rights. Check other places that build SQL strings too.

### goi-service-khac-bi-cham-hoac-chet-thi-sao
- **Tình huống:** Service khuyến mãi bị chậm 30 giây, và cả trang thanh toán bị treo theo vì hết thread.
- **Problem:** The promotion service slows to 30 seconds per call, and the whole checkout page hangs because threads run out.
- **Cách xử lý:** Đặt timeout ngắn (ví dụ 500 ms) cho lời gọi khuyến mãi, thêm circuit breaker để ngừng gọi khi lỗi nhiều, và fallback là "không áp khuyến mãi". Thanh toán vẫn chạy, chỉ mất phần không thiết yếu.
- **Solution:** Set a short timeout (say 500 ms) on the promotion call, add a circuit breaker that stops calling when failures pile up, and fall back to "no promotion". Checkout keeps working and only loses the non-essential part.

### synchronous-hay-asynchronous-giua-cac-service
- **Tình huống:** Khi đặt hàng, service gọi đồng bộ lần lượt email, SMS và điểm thưởng, nên chỉ cần SMS chậm là khách phải chờ lâu mới thấy "đặt hàng thành công".
- **Problem:** On checkout, the service calls email, SMS and loyalty points synchronously, so a slow SMS provider makes customers wait to see "order placed".
- **Cách xử lý:** Chỉ giữ đồng bộ những bước bắt buộc (giữ hàng, thanh toán). Phát event `OrderPlaced` lên queue để email, SMS và điểm thưởng xử lý bất đồng bộ, với consumer idempotent và dead-letter queue.
- **Solution:** Keep only the required steps synchronous (reserving stock, payment). Publish an `OrderPlaced` event to a queue so email, SMS and loyalty process it asynchronously, with idempotent consumers and a dead-letter queue.

### api-gateway-lam-gi
- **Tình huống:** 12 microservice mỗi cái tự kiểm tra JWT, tự cấu hình CORS và rate limit theo cách khác nhau, và hay có lỗi bảo mật ở service mới.
- **Problem:** Twelve microservices each validate JWTs, configure CORS and rate limits in their own way, and new services keep having security gaps.
- **Cách xử lý:** Đặt một API gateway (ví dụ Spring Cloud Gateway) làm cửa vào duy nhất: xác thực token, CORS, rate limit và log tập trung ở đó. Service phía sau chỉ còn kiểm tra quyền theo nghiệp vụ.
- **Solution:** Put an API gateway (for example Spring Cloud Gateway) in front as the single entry point: token validation, CORS, rate limiting and logging live there. Services behind it only check business permissions.

### tich-hop-voi-he-thong-co-san-enterprise-integration
- **Tình huống:** Gọi API của một nhà cung cấp bị timeout, nhưng không rõ bên kia đã tạo giao dịch hay chưa. Gọi lại thì sợ bị trùng.
- **Problem:** A call to a supplier's API times out, and you don't know whether they created the transaction. Calling again might duplicate it.
- **Cách xử lý:** Gửi kèm mã tham chiếu duy nhất của mình trong mỗi request. Khi timeout, đừng gọi tạo lại ngay; hãy tra trạng thái theo mã đó, hoặc để job đối soát định kỳ xác nhận. Chỉ tạo lại khi chắc chắn bên kia chưa có.
- **Solution:** Send your own unique reference in every request. On a timeout, don't create it again right away; query the status by that reference, or let a periodic reconciliation job confirm it. Only create it again when you're sure the other side doesn't have it.

### theo-doi-he-thong-va-xu-ly-su-co-production
- **Tình huống:** 10 phút sau khi deploy, tỷ lệ lỗi tăng từ 0,1% lên 8% và khách hàng bắt đầu phản ánh.
- **Problem:** Ten minutes after a deploy, the error rate jumps from 0.1% to 8% and customers start complaining.
- **Cách xử lý:** Ưu tiên giảm ảnh hưởng trước: rollback về bản trước ngay, vì thời điểm trùng với deploy. Sau đó dùng log có correlation id và metric để tìm nguyên nhân, sửa, thêm test hoặc cảnh báo, và viết postmortem.
- **Solution:** Limit the impact first: roll back to the previous version right away, since the timing matches the deploy. Then use logs with correlation ids and metrics to find the cause, fix it, add a test or an alert, and write a postmortem.

### scale-mot-service-the-nao
- **Tình huống:** Đợt khuyến mãi, lượng truy cập gấp 10 lần, CPU của service bình thường nhưng request vẫn chậm và DB đạt 100% CPU.
- **Problem:** During a sale, traffic is ten times higher, the service's CPU is fine, but requests are slow and the database is at 100% CPU.
- **Cách xử lý:** Thêm instance service không giúp gì, vì nút thắt nằm ở DB. Tìm query nặng nhất bằng slow query log và thêm index, cache các dữ liệu đọc nhiều như trang sản phẩm, chuyển việc không gấp sang queue, và cho báo cáo đọc từ replica.
- **Solution:** Adding service instances won't help, because the bottleneck is the database. Find the heaviest queries in the slow query log and add indexes, cache read-heavy data like product pages, move non-urgent work to queues, and send reports to a replica.

### optimistic-va-pessimistic-locking
- **Tình huống:** Hai nhân viên cùng mở và sửa thông tin một khách hàng. Người lưu sau ghi đè mất thay đổi của người lưu trước mà không ai biết.
- **Problem:** Two staff members open and edit the same customer at once. The one who saves last silently overwrites the other's changes.
- **Cách xử lý:** Đây là lost update. Thêm cột `@Version` (optimistic locking): người lưu sau nhận lỗi xung đột và được yêu cầu tải lại dữ liệu mới. Ở đây không cần khoá thật, vì sửa cùng lúc là hiếm.
- **Solution:** That's a lost update. Add a `@Version` column (optimistic locking): the second save gets a conflict and is asked to reload the latest data. No real lock is needed, because simultaneous edits are rare.

### sqs-rabbitmq-va-kafka
- **Tình huống:** Mỗi khi có đơn mới, ba service (kho, kế toán, phân tích) đều cần nhận sự kiện, và phân tích muốn đọc lại dữ liệu của tuần trước.
- **Problem:** Every new order must reach three services (stock, accounting, analytics), and analytics wants to re-read last week's events.
- **Cách xử lý:** Một queue thường chỉ giao mỗi message cho một consumer và xoá sau khi xử lý. Kafka hợp hơn: mỗi service là một consumer group đọc độc lập, và message được giữ theo retention nên phân tích có thể lùi offset để đọc lại.
- **Solution:** A plain queue delivers each message to one consumer and deletes it after processing. Kafka fits better: each service is its own consumer group reading independently, and messages are kept for the retention period, so analytics can rewind its offset to replay.

### mysql-va-mongodb
- **Tình huống:** Mỗi bài viết lưu toàn bộ bình luận nhúng trong một document MongoDB, và các bài nổi tiếng bắt đầu lỗi vì document quá lớn.
- **Problem:** Each post stores all its comments embedded in one MongoDB document, and popular posts start failing because the document is too large.
- **Cách xử lý:** Mảng nhúng tăng không giới hạn và chạm giới hạn 16 MB. Chuyển bình luận sang collection riêng tham chiếu `postId`, có index `(postId, createdAt)`; document bài viết chỉ giữ số bình luận và vài bình luận mới nhất.
- **Solution:** The embedded array grows without limit and hits the 16 MB cap. Move comments to their own collection referencing `postId`, indexed on `(postId, createdAt)`; the post keeps only a comment count and the latest few comments.

### giao-tiep-dong-bo-va-bat-dong-bo-giua-service
- **Tình huống:** Service đơn hàng lưu đơn vào DB rồi gửi event lên queue. Queue bị lỗi đúng lúc đó, nên đơn đã có nhưng kho không bao giờ biết để giữ hàng.
- **Problem:** The order service saves an order, then publishes an event. The queue fails at that moment, so the order exists but the stock service never hears about it.
- **Cách xử lý:** Dùng outbox pattern: ghi event vào bảng outbox trong cùng transaction với đơn, rồi một job riêng đọc outbox và gửi lên queue, thử lại tới khi thành công. Consumer phải idempotent vì event có thể đến hai lần.
- **Solution:** Use the outbox pattern: write the event to an outbox table in the same transaction as the order, and a separate job publishes it, retrying until it succeeds. The consumer must be idempotent, because an event can arrive twice.

### unit-test-va-integration-test
- **Tình huống:** Toàn bộ test chạy với H2 đều xanh, nhưng lên production thì một query dùng hàm riêng của MySQL bị lỗi cú pháp.
- **Problem:** All tests pass on H2, but in production a query using a MySQL-specific function fails with a syntax error.
- **Cách xử lý:** H2 không giống MySQL về cú pháp, khoá và isolation. Viết integration test cho repository bằng Testcontainers với đúng version MySQL của production; giữ unit test có mock cho logic nghiệp vụ.
- **Solution:** H2 differs from MySQL in syntax, locking and isolation. Write repository integration tests with Testcontainers on the same MySQL version as production, and keep mocked unit tests for business logic.

### kafka
- **Tình huống:** Các event "tạo đơn", "thanh toán", "hủy" của cùng một đơn đôi khi được xử lý sai thứ tự, ví dụ hủy trước khi tạo.
- **Problem:** The "created", "paid" and "cancelled" events for the same order are sometimes processed out of order, like cancelled before created.
- **Cách xử lý:** Kafka chỉ giữ thứ tự trong một partition. Dùng `orderId` làm key của message để mọi event của một đơn vào cùng partition, và consumer xử lý tuần tự trong partition đó.
- **Solution:** Kafka only keeps order within a partition. Use `orderId` as the message key so all events for an order go to the same partition, and the consumer processes that partition in order.

### saga-va-outbox
- **Tình huống:** Đặt tour gồm giữ phòng khách sạn, giữ vé máy bay và thu tiền, ở ba service khác nhau. Thu tiền thất bại sau khi đã giữ phòng và vé.
- **Problem:** Booking a trip means reserving a hotel, reserving a flight and charging the card, across three services. The charge fails after the hotel and flight are reserved.
- **Cách xử lý:** Dùng saga: mỗi bước có hành động bù trừ. Khi thu tiền lỗi, orchestrator gọi "hủy vé" rồi "hủy phòng". Các hành động bù trừ phải idempotent, và event giữa các bước được gửi qua outbox để không bị mất.
- **Solution:** Use a saga: every step has a compensating action. When the charge fails, the orchestrator calls "cancel flight", then "cancel hotel". Compensations must be idempotent, and events between steps go through an outbox so none are lost.

### spring-transactional
- **Tình huống:** Method `@Transactional` gọi API thanh toán bên ngoài mất 20 giây. Khi tải cao, connection pool cạn và các API khác cũng lỗi.
- **Problem:** A `@Transactional` method calls an external payment API that takes 20 seconds. Under load, the connection pool runs dry and other APIs fail too.
- **Cách xử lý:** Transaction giữ connection DB suốt lúc chờ mạng. Tách ra: transaction ngắn lưu đơn trạng thái PENDING, gọi thanh toán ngoài transaction, rồi một transaction ngắn khác cập nhật kết quả.
- **Solution:** The transaction holds a database connection while waiting on the network. Split it: a short transaction saves the order as PENDING, the payment call happens outside any transaction, and another short transaction records the result.

### testing-chuan-bi-mot-cau-ngan-phong-khi-bi-hoi
- **Tình huống:** Bug tính sai giảm giá cho đơn đúng 1.000.000 đồng lọt lên production dù coverage báo 85%.
- **Problem:** A bug that miscalculates the discount for an order of exactly 1,000,000 VND reaches production even though coverage is 85%.
- **Cách xử lý:** Coverage cao không có nghĩa là đã kiểm tra trường hợp biên. Thêm test tham số hóa (`@ParameterizedTest`) cho các giá trị ngay dưới, đúng bằng và ngay trên ngưỡng, và viết test tái hiện bug trước khi sửa.
- **Solution:** High coverage doesn't mean the edges were tested. Add a `@ParameterizedTest` for values just below, exactly at and just above the threshold, and write a test that reproduces the bug before fixing it.

### distributed-lock-dung-gi-instance-giu-lock-bi-crash-thi-sao
- **Tình huống:** Một instance giữ lock tính lại số dư của khách thì bị kill. Từ đó không instance nào xử lý được khách đó nữa.
- **Problem:** An instance holding the lock to recalculate a customer's balance gets killed. After that, no instance can process that customer.
- **Cách xử lý:** Lock không có thời hạn nên bị giữ mãi. Thêm thời hạn (lease) cho lock, gia hạn bằng heartbeat khi việc còn chạy, và khi ghi kết quả thì kiểm tra version để chặn instance cũ ghi đè.
- **Solution:** The lock has no expiry, so it's held forever. Give it a lease, renew it with a heartbeat while the work is running, and check a version when writing the result so a stale instance can't overwrite it.

### idempotency-cho-sqs-message
- **Tình huống:** Khách bị cộng điểm thưởng hai lần cho một đơn, vì message xử lý lâu hơn visibility timeout và bị giao lại.
- **Problem:** A customer gets loyalty points twice for one order, because the message took longer than the visibility timeout and was redelivered.
- **Cách xử lý:** Tăng visibility timeout cho phù hợp với thời gian xử lý, và làm consumer idempotent: lưu message id hoặc order id vào bảng có unique constraint trong cùng transaction với việc cộng điểm. Message trùng sẽ bị bỏ qua.
- **Solution:** Raise the visibility timeout to fit the processing time, and make the consumer idempotent: store the message or order id in a table with a unique constraint, in the same transaction as adding the points. Duplicates are then skipped.

### transactional-goi-noi-bo-trong-cung-class
- **Tình huống:** Method `importAll()` gọi `importOne()` có `@Transactional(REQUIRES_NEW)` trong cùng class, để mỗi dòng lỗi không làm hỏng cả lô. Nhưng một dòng lỗi vẫn rollback hết.
- **Problem:** `importAll()` calls `importOne()`, marked `@Transactional(REQUIRES_NEW)`, in the same class so a bad row doesn't spoil the batch. But one bad row still rolls everything back.
- **Cách xử lý:** Lời gọi nội bộ bỏ qua proxy nên annotation không được áp dụng. Chuyển `importOne()` sang một bean khác, hoặc dùng `TransactionTemplate` với `PROPAGATION_REQUIRES_NEW` cho từng dòng.
- **Solution:** The internal call bypasses the proxy, so the annotation is ignored. Move `importOne()` into another bean, or use a `TransactionTemplate` with `PROPAGATION_REQUIRES_NEW` for each row.

### cau-hoi-ky-thuat-da-luyen-optimistic-va-pessimistic-locking
- **Tình huống:** Flash sale 100 sản phẩm, 5.000 người bấm mua cùng lúc. Dùng optimistic locking thì phần lớn request retry rồi thất bại và DB quá tải.
- **Problem:** A flash sale of 100 items gets 5,000 buyers at once. With optimistic locking, most requests retry, fail, and overload the database.
- **Cách xử lý:** Với một dòng bị tranh chấp nhiều như vậy, dùng một câu update có điều kiện: `UPDATE stock SET qty = qty - 1 WHERE sku = ? AND qty > 0`. Kết quả 0 dòng nghĩa là hết hàng. Muốn nhẹ DB hơn nữa thì trừ trước trong Redis bằng `DECR`.
- **Solution:** For such a hot row, use one conditional update: `UPDATE stock SET qty = qty - 1 WHERE sku = ? AND qty > 0`. Zero rows updated means sold out. To spare the database further, decrement first in Redis with `DECR`.

### sqs-va-kafka
- **Tình huống:** Team cần một hàng đợi để xử lý file upload ở nền trên AWS, khối lượng vừa phải, không cần đọc lại. Có người đề xuất dựng Kafka.
- **Problem:** The team needs a queue for background processing of uploaded files on AWS, with moderate volume and no replay. Someone suggests running Kafka.
- **Cách xử lý:** SQS là đủ: do AWS quản lý, không phải vận hành, có sẵn dead-letter queue và scale theo độ sâu queue. Kafka chỉ đáng khi cần nhiều consumer group, đọc lại event hoặc throughput rất cao.
- **Solution:** SQS is enough: AWS runs it, there's nothing to operate, it has built-in dead-letter queues, and you can scale on queue depth. Kafka is only worth it for many consumer groups, event replay or very high throughput.

### thiet-ke-inventory-service-chong-ban-vuot
- **Tình huống:** Kho còn 1 sản phẩm, hai khách thanh toán cùng lúc, và cả hai đều đặt thành công.
- **Problem:** One item is left in stock, two customers check out at the same time, and both orders succeed.
- **Cách xử lý:** Đọc tồn rồi mới trừ là hai bước nên bị race. Giữ hàng bằng một câu update nguyên tử (`... SET reserved = reserved + 1 WHERE available >= 1`) hoặc kiểm tra version; người thua nhận "hết hàng". Phần giữ có thời hạn và được nhả nếu không thanh toán.
- **Solution:** Reading stock and then deducting it is two steps, so it races. Reserve with one atomic update (`... SET reserved = reserved + 1 WHERE available >= 1`) or a version check; the loser gets "out of stock". Reservations expire and are released if unpaid.

### khach-bam-dat-hang-hai-lan
- **Tình huống:** Khách bấm nút "Đặt hàng" hai lần trên trang chậm, và bị trừ tiền hai lần.
- **Problem:** A customer clicks "Place order" twice on a slow page and is charged twice.
- **Cách xử lý:** Khoá nút trên giao diện chỉ là lớp đầu. Client tạo một idempotency key cho mỗi lần đặt; server lưu key với unique constraint trong cùng transaction tạo đơn, và trả lại đơn cũ khi gặp key trùng. Gửi cùng key đó sang cổng thanh toán.
- **Solution:** Disabling the button is only the first layer. The client creates one idempotency key per order attempt; the server stores it with a unique constraint in the same transaction that creates the order, and returns the original order for a repeated key. Pass the same key to the payment gateway.

### ai-doc-du-lieu-mysql-an-toan-the-nao
- **Tình huống:** Team muốn chatbot nội bộ trả lời "tháng này bán được bao nhiêu", và có người đề xuất đưa thẳng chuỗi kết nối DB cho chatbot.
- **Problem:** The team wants an internal chatbot to answer "how much did we sell this month", and someone suggests giving it the database connection string directly.
- **Cách xử lý:** Không cho truy cập SQL trực tiếp. Mở vài API chỉ đọc có sẵn bộ lọc (doanh thu theo tháng, tồn kho theo mã), áp quyền của người hỏi, che dữ liệu cá nhân và ghi log mọi lời gọi. Chatbot chỉ gọi các API đó như tool.
- **Solution:** Don't give it direct SQL access. Expose a few read-only APIs with fixed filters (revenue by month, stock by SKU), apply the asking user's permissions, mask personal data and log every call. The chatbot calls only those APIs as tools.

### microservices-mot-buoc-loi-thi-giu-du-lieu-nhat-quan-the-nao
- **Tình huống:** Đơn đã thanh toán nhưng service giao hàng bị lỗi khi tạo vận đơn, và đơn kẹt ở trạng thái "đã thanh toán" mà không ai biết.
- **Problem:** An order is paid, but the shipping service fails to create the shipment, and the order sits in "paid" with nobody noticing.
- **Cách xử lý:** Retry bước tạo vận đơn một cách idempotent theo order id, có backoff. Hết số lần retry thì đưa vào dead-letter queue và cảnh báo. Thêm job đối soát định kỳ tìm các đơn "đã thanh toán" quá X phút chưa có vận đơn.
- **Solution:** Retry shipment creation idempotently by order id, with backoff. When retries run out, send it to a dead-letter queue and alert. Add a periodic reconciliation job that finds orders paid more than X minutes ago with no shipment.
