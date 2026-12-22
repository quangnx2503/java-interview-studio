<!-- Là gì / Thế nào / Vì sao for each card, keyed by card id (the last part of #/learn/<id>). -->

### hashmap-hoat-dong-the-nao
- **Là gì:** Bảng băm lưu cặp key–value, tìm/thêm/xoá trung bình O(1), không giữ thứ tự, cho phép một key `null`.
- **Thế nào:** `hashCode()` được trộn bit rồi lấy `hash & (n-1)` ra chỉ số bucket; trong bucket so bằng `equals`. Va chạm nằm chung bucket (list, quá 8 thì thành cây); đầy 75% thì gấp đôi mảng.
- **Vì sao:** Va chạm là không tránh được: `hashCode` chỉ có 2^32 giá trị trong khi số key là vô hạn, và hai hash khác nhau vẫn có thể chung bucket vì chỉ lấy vài bit thấp. Vì vậy luôn phải có bước `equals`.

### hashmap-hashtable-va-concurrenthashmap-khac-gi-nhau
- **Là gì:** Ba cài đặt `Map`: HashMap không an toàn luồng, Hashtable khoá cả bảng (legacy), ConcurrentHashMap an toàn luồng và chạy song song tốt.
- **Thế nào:** ConcurrentHashMap đọc gần như không khoá, ghi dùng CAS vào bucket rỗng hoặc khoá riêng node đầu của bucket, nên các bucket khác nhau ghi song song.
- **Vì sao:** HashMap dùng chung giữa nhiều thread có thể mất dữ liệu hoặc hỏng cấu trúc khi resize; khoá cả bảng như Hashtable thì an toàn nhưng biến mọi thao tác thành tuần tự.

### tong-quan-collections-list-set-map-queue
- **Là gì:** Bốn nhóm interface chính của Java Collections: `List`, `Set`, `Map`, `Queue/Deque`, mỗi nhóm có nhiều cài đặt.
- **Thế nào:** Chọn theo cách truy cập: theo vị trí → List; không trùng → Set; tra theo key → Map; xử lý theo thứ tự lấy ra → Queue. Sau đó chọn cài đặt theo thứ tự cần giữ và độ phức tạp.
- **Vì sao:** Chọn đúng cấu trúc quyết định độ phức tạp (`contains` trên List là O(n), trên HashSet là O(1)) và làm rõ ý đồ của code.

### arraylist-va-linkedlist
- **Là gì:** Hai cài đặt `List`: ArrayList dựa trên mảng động, LinkedList là danh sách liên kết đôi.
- **Thế nào:** ArrayList truy cập theo index O(1), đầy thì tạo mảng lớn hơn khoảng 1,5 lần và chép sang. LinkedList phải đi từng node mới tới vị trí, mỗi node có thêm hai con trỏ.
- **Vì sao:** Trên phần cứng thật, dữ liệu liền nhau tận dụng cache CPU nên ArrayList thường nhanh hơn kể cả khi chèn giữa; lợi thế O(1) của LinkedList bị mất vì phải tìm node trước.

### hashset-linkedhashset-treeset-va-hashmap-linkedhashmap-treem
- **Là gì:** Ba họ Set/Map khác nhau ở thứ tự duyệt: Hash không đảm bảo thứ tự, LinkedHash giữ thứ tự thêm (hoặc truy cập), Tree sắp xếp theo key.
- **Thế nào:** HashSet bọc một HashMap; LinkedHash thêm danh sách liên kết đôi nối các entry; Tree dùng cây đỏ–đen và so sánh bằng `compareTo`/`Comparator`.
- **Vì sao:** Mỗi thứ tự có giá: giữ thứ tự thêm tốn thêm bộ nhớ, sắp xếp làm thao tác thành O(log n) nhưng cho phép tìm khoảng (`subMap`, `floorKey`).

### comparable-va-comparator
- **Là gì:** Hai cách định nghĩa thứ tự: `Comparable` là thứ tự tự nhiên nằm trong class, `Comparator` là thứ tự bên ngoài truyền vào.
- **Thế nào:** `compareTo`/`compare` trả số âm, 0, dương; `Comparator.comparing(...).thenComparing(...)` ghép nhiều tiêu chí, `nullsLast` xử lý null.
- **Vì sao:** Tách thứ tự khỏi class cho phép nhiều cách sắp xếp mà không sửa class; và TreeSet/TreeMap coi `compare == 0` là trùng, nên thứ tự sai sẽ âm thầm làm mất phần tử.

### concurrentmodificationexception-va-fail-fast
- **Là gì:** Lỗi ném ra khi collection bị sửa cấu trúc (thêm/xoá) trong lúc đang duyệt bằng iterator, trừ khi sửa qua chính iterator đó.
- **Thế nào:** Collection giữ bộ đếm `modCount`; iterator ghi lại giá trị lúc tạo và kiểm tra ở mỗi `next()`, lệch thì ném lỗi.
- **Vì sao:** Duyệt tiếp trên cấu trúc đã đổi có thể bỏ sót hoặc lặp phần tử; báo lỗi sớm tốt hơn cho kết quả sai âm thầm. Đây chỉ là cơ chế "cố gắng", không phải bảo đảm an toàn luồng.

### collection-bat-bien-list-of-arrays-aslist-unmodifiablelist
- **Là gì:** Các cách tạo List không cho sửa: `List.of` bất biến thật, `Arrays.asList` cố định kích thước, `unmodifiableList` chỉ là view chỉ đọc.
- **Thế nào:** Các method sửa ném `UnsupportedOperationException`; `List.copyOf` tạo bản sao độc lập bất biến.
- **Vì sao:** Trả về collection bất biến ngăn người gọi sửa trạng thái bên trong, và dữ liệu không đổi thì chia sẻ giữa các thread mà không cần khoá.

### synchronized-volatile-reentrantlock-va-atomic
- **Là gì:** Bốn công cụ đồng bộ: `synchronized` và `ReentrantLock` cho loại trừ lẫn nhau, `volatile` chỉ cho tính nhìn thấy, `Atomic*` cho cập nhật nguyên tử không khoá.
- **Thế nào:** Lock bảo đảm một thread trong vùng găng và đẩy thay đổi ra bộ nhớ khi nhả khoá; `volatile` cấm cache/sắp xếp lại; Atomic dùng lệnh CAS của CPU và thử lại khi thất bại.
- **Vì sao:** `count++` gồm đọc–cộng–ghi, hai thread chen nhau sẽ mất cập nhật; mỗi CPU lại có cache riêng nên không có quy tắc happens-before thì thread khác có thể không bao giờ thấy giá trị mới.

### thread-pool-va-executorservice
- **Là gì:** Nhóm thread dùng lại để chạy task, quản lý bằng `ExecutorService`/`ThreadPoolExecutor`.
- **Thế nào:** Task mới dùng core thread, rồi xếp vào queue, queue đầy mới tăng tới max thread, quá nữa thì áp rejection policy.
- **Vì sao:** Tạo thread hệ điều hành tốn bộ nhớ (stack khoảng 1MB) và thời gian; giới hạn số thread và độ dài queue giữ hệ thống ổn định khi tải tăng thay vì sập vì OOM.

### completablefuture
- **Là gì:** Một Future có thể tự hoàn thành và ghép chuỗi, dùng để chạy việc bất đồng bộ và kết hợp kết quả không cần chặn thread.
- **Thế nào:** `supplyAsync` chạy trên executor; `thenApply`/`thenCompose` nối bước; `allOf` chờ nhiều việc; `exceptionally`/`handle` xử lý lỗi; `orTimeout` đặt giới hạn thời gian.
- **Vì sao:** Gọi ba service độc lập tuần tự mất tổng thời gian ba lần gọi; chạy song song chỉ mất bằng lần gọi chậm nhất. `Future.get()` cũ phải chặn thread và không ghép được.

### bo-nho-jvm-va-gc
- **Là gì:** JVM chia bộ nhớ thành heap (object, chia young/old), stack theo từng thread, và Metaspace (metadata của class); GC tự thu hồi object không còn dùng.
- **Thế nào:** GC đánh dấu object còn với tới được từ GC roots, phần còn lại bị thu hồi. Young gen được dọn thường xuyên; object sống sót lâu được chuyển sang old gen. G1 chia heap thành region và dọn region nhiều rác trước.
- **Vì sao:** Hầu hết object chết sớm, nên dọn riêng vùng young nhỏ thì nhanh và rẻ; chia thế hệ giúp pause ngắn thay vì quét cả heap mỗi lần.

### vi-sao-string-bat-bien-immutable
- **Là gì:** Một `String` đã tạo thì không đổi nội dung; mọi phép "sửa" đều trả về object mới.
- **Thế nào:** Mảng byte bên trong là `private final` và không lộ ra ngoài, class `String` là `final` nên không subclass được; literal giống nhau dùng chung một object trong String pool.
- **Vì sao:** Bất biến mới cho phép dùng chung qua pool, cache `hashCode` (key HashMap an toàn), chia sẻ giữa các thread không cần khoá, và an toàn khi dùng làm đường dẫn file, URL, tên class (không bị đổi sau khi đã kiểm tra).

### string-stringbuilder-va-stringbuffer
- **Là gì:** String bất biến; StringBuilder là chuỗi sửa được, không đồng bộ; StringBuffer giống StringBuilder nhưng các method `synchronized`.
- **Thế nào:** StringBuilder giữ một mảng có dư chỗ, `append` ghi tiếp vào mảng và chỉ giãn khi đầy; `toString()` tạo String cuối cùng.
- **Vì sao:** Nối String trong vòng lặp tạo một object mới và chép lại toàn bộ chuỗi mỗi vòng (O(n²)); StringBuilder chỉ chép khi giãn mảng. StringBuffer hiếm khi cần vì một chuỗi đang dựng thường chỉ thuộc về một thread.

### checked-va-unchecked-exception
- **Là gì:** Checked exception (con của `Exception`, không phải `RuntimeException`) bắt buộc khai báo hoặc bắt; unchecked (con của `RuntimeException`) thì không.
- **Thế nào:** Trình biên dịch kiểm tra checked exception ở mọi lời gọi; unchecked đi thẳng lên tới nơi xử lý chung như `@ControllerAdvice`.
- **Vì sao:** Checked hợp với lỗi người gọi có thể xử lý được (file không có); nhưng nó lan chữ ký qua mọi tầng và không đi được qua lambda, nên service Spring thường dùng unchecked và xử lý tập trung.

### tinh-nang-java-8-den-21-hay-dung
- **Là gì:** Các tính năng hay dùng từ Java 8 đến 21: lambda, Stream, Optional, `java.time`, `var`, record, sealed class, text block, pattern matching, virtual thread.
- **Thế nào:** Record sinh sẵn constructor, getter, `equals`/`hashCode`/`toString`; sealed giới hạn các lớp con; switch pattern kiểm tra đủ trường hợp; virtual thread do JVM lập lịch trên ít thread hệ điều hành.
- **Vì sao:** Mỗi tính năng bớt code thừa hoặc chuyển lỗi từ lúc chạy sang lúc biên dịch (switch thiếu case không biên dịch được), và virtual thread cho code chặn kiểu cũ mà vẫn scale như code bất đồng bộ.

### equals-va-hashcode-contract
- **Là gì:** Hợp đồng giữa hai method của `Object`: hai object `equals` nhau thì phải có cùng `hashCode`; chiều ngược lại không bắt buộc.
- **Thế nào:** `equals` so các field nghiệp vụ và tuân năm quy tắc (phản xạ, đối xứng, bắc cầu, nhất quán, khác null); `hashCode` tính từ đúng các field đó, ví dụ `Objects.hash(...)`.
- **Vì sao:** Collection dạng hash chọn bucket theo `hashCode` trước rồi mới gọi `equals` trong bucket; hai object bằng nhau mà hash khác thì rơi vào hai bucket và không bao giờ được so với nhau.

### stream-api
- **Là gì:** Pipeline xử lý dữ liệu kiểu khai báo trên một nguồn (collection, mảng, file): các bước trung gian lazy và một bước kết thúc.
- **Thế nào:** Bước trung gian (`filter`, `map`) chỉ dựng pipeline; bước kết thúc (`collect`, `count`) mới kéo từng phần tử đi qua toàn bộ chuỗi, có thể dừng sớm với `findFirst`, `limit`.
- **Vì sao:** Viết "làm gì" thay vì "làm thế nào" dễ đọc hơn vòng lặp lồng nhau; lazy giúp không tạo collection trung gian và xử lý được nguồn rất lớn hoặc vô hạn.

### threadlocal-va-ro-ri-bo-nho
- **Là gì:** Biến mà mỗi thread có một bản sao riêng, dùng cho ngữ cảnh theo request (user hiện tại, request id, transaction).
- **Thế nào:** Giá trị nằm trong `ThreadLocalMap` của chính đối tượng `Thread`, key là ThreadLocal (tham chiếu yếu), value là tham chiếu mạnh.
- **Vì sao:** Tránh phải truyền ngữ cảnh qua mọi tham số và không cần khoá. Nhưng thread trong pool sống rất lâu, nên quên `remove()` thì value không được thu hồi và lọt sang request sau.

### deadlock-trong-java-va-virtual-thread
- **Là gì:** Deadlock là khi các thread chờ nhau mãi mãi vì mỗi thread giữ một khoá mà thread kia cần. Virtual thread là thread nhẹ do JVM quản lý.
- **Thế nào:** Deadlock cần đủ bốn điều kiện (độc quyền, giữ và chờ, không thu hồi, chờ vòng tròn); phá một điều kiện là hết, thường bằng khoá theo thứ tự cố định hoặc `tryLock` có timeout.
- **Vì sao:** Deadlock không tự hết và không báo lỗi, ứng dụng chỉ treo; virtual thread làm việc chặn rẻ hơn nhưng không đổi logic khoá, nên vẫn deadlock như thường.

### design-pattern-hay-hoi
- **Là gì:** Lời giải mẫu đã được đặt tên cho các vấn đề thiết kế lặp lại: Singleton, Factory, Builder, Strategy, Observer, Decorator, Proxy, Template method.
- **Thế nào:** Mỗi pattern tách phần hay đổi khỏi phần ổn định, ví dụ Strategy đưa thuật toán ra sau một interface và chọn implementation lúc chạy.
- **Vì sao:** Code dễ mở rộng mà không sửa chỗ đang chạy, và tên pattern là ngôn ngữ chung khi trao đổi thiết kế. Dùng pattern khi không có vấn đề thật thì chỉ thêm tầng thừa.

### solid
- **Là gì:** Năm nguyên tắc thiết kế hướng đối tượng: Single responsibility, Open–closed, Liskov substitution, Interface segregation, Dependency inversion.
- **Thế nào:** Class nhỏ một trách nhiệm; thêm hành vi bằng class mới cài interface; lớp con giữ đúng hợp đồng của lớp cha; interface nhỏ; phụ thuộc vào abstraction và để container tiêm vào.
- **Vì sao:** Thay đổi chỉ chạm vào ít chỗ, test được từng phần bằng mock, và thêm tính năng không làm vỡ code đang chạy. Áp máy móc thì sinh quá nhiều interface một implementation.

### serialization
- **Là gì:** Chuyển object thành byte hoặc văn bản để lưu hay gửi đi, và dựng lại object từ đó (deserialization).
- **Thế nào:** Java serialization ghi cả cấu trúc class qua `Serializable`; JSON (Jackson) ánh xạ field sang văn bản; Protobuf/Avro dùng schema để mã hoá nhị phân gọn.
- **Vì sao:** Dữ liệu phải qua mạng, queue, cache hay đĩa. Định dạng có schema và quy tắc tương thích phiên bản cho phép các service nâng cấp lệch nhau; Java serialization thì gắn chặt với class và từng là lỗ hổng chạy code từ xa.

### reflection-la-gi-va-dung-khi-nao
- **Là gì:** API cho phép chương trình xem và dùng class, method, field, annotation lúc chạy mà không cần biết chúng lúc biên dịch.
- **Thế nào:** Bắt đầu từ đối tượng `Class<?>`, lấy `Constructor`/`Method`/`Field` rồi gọi `newInstance`, `invoke`, `get`/`set`; `setAccessible(true)` vượt qua private.
- **Vì sao:** Framework (Spring, Hibernate, Jackson) phải làm việc với class của bạn mà nó chưa từng thấy. Đổi lại: chậm hơn gọi trực tiếp, mất kiểm tra kiểu lúc biên dịch và phá đóng gói.

### annotation-hoat-dong-the-nao
- **Là gì:** Metadata gắn vào class, method, field, tham số; tự nó không làm gì cả.
- **Thế nào:** `@Retention` quyết định annotation còn tới đâu (SOURCE, CLASS, RUNTIME); framework đọc annotation RUNTIME bằng reflection, còn annotation processor (Lombok, MapStruct) đọc lúc biên dịch để sinh code.
- **Vì sao:** Cho phép khai báo hành vi (transaction, mapping, validation) ngay cạnh code thay vì file cấu hình riêng, và tách mối quan tâm chung khỏi logic nghiệp vụ.

### generics-va-type-erasure
- **Là gì:** Generics cho kiểm tra kiểu lúc biên dịch với tham số kiểu như `List<String>`; type erasure là việc xoá tham số kiểu đó trong bytecode.
- **Thế nào:** Compiler kiểm tra kiểu, rồi thay `T` bằng giới hạn trên (thường là `Object`) và tự chèn ép kiểu; lúc chạy `List<String>` và `List<Integer>` cùng là `ArrayList`.
- **Vì sao:** Erasure được chọn để giữ tương thích ngược với code và thư viện viết trước Java 5. Hệ quả là không thể `new T()`, `instanceof List<String>` hay overload chỉ khác tham số kiểu.

### classloader-va-qua-trinh-nap-lop
- **Là gì:** Thành phần nạp file `.class` vào JVM khi lớp được dùng lần đầu; các ClassLoader xếp theo cây cha–con.
- **Thế nào:** Qua ba giai đoạn loading, linking (verify, prepare, resolve) và initialization; mỗi loader hỏi cha trước (parent delegation) rồi mới tự tìm.
- **Vì sao:** Hỏi cha trước bảo đảm lớp lõi như `java.lang.String` không bị thay thế; loader riêng cho phép cô lập ứng dụng trong một server, nạp lại code nóng và plugin.

### java-memory-model-va-happens-before
- **Là gì:** Bộ quy tắc của Java quy định khi nào ghi của thread này chắc chắn được thread khác nhìn thấy, và theo thứ tự nào.
- **Thế nào:** Quan hệ happens-before được tạo bởi `synchronized`, `volatile`, `Thread.start/join`, field `final` và các lớp concurrent; có quan hệ đó thì mọi ghi trước đó đều hiện ra cho phía đọc.
- **Vì sao:** Compiler và CPU sắp xếp lại lệnh, mỗi lõi có cache riêng để chạy nhanh; không có quy tắc chung thì code đa luồng đúng trên máy này có thể sai trên máy khác.

### ioc-va-dependency-injection
- **Là gì:** IoC là việc giao quyền tạo và nối object cho container; DI là cách container đưa dependency vào object (qua constructor, setter hoặc field).
- **Thế nào:** Spring quét các class có `@Component`/`@Bean`, dựng đồ thị phụ thuộc, tạo bean theo thứ tự và truyền bean cần thiết vào constructor; trùng kiểu thì dùng `@Primary`/`@Qualifier`.
- **Vì sao:** Class không tự `new` implementation cụ thể nên đổi cài đặt chỉ cần đổi cấu hình, test thay bằng mock dễ dàng, và container áp được tính năng chung (transaction, proxy) cho mọi bean.

### bean-scope-va-singleton-co-thread-safe-khong
- **Là gì:** Scope quyết định số instance của một bean: singleton (mặc định, một cho cả container), prototype, request, session.
- **Thế nào:** Singleton được tạo một lần và mọi thread dùng chung; Spring không tự đồng bộ gì cả. Request/session scope được tiêm qua proxy, proxy tìm đúng instance của request hiện tại.
- **Vì sao:** Singleton bean không tự thread-safe; nó an toàn chỉ khi stateless. Lưu dữ liệu request vào field thì các request đồng thời ghi đè lên nhau.

### bean-lifecycle
- **Là gì:** Chuỗi bước Spring thực hiện với một bean từ khi tạo đến khi huỷ.
- **Thế nào:** Tạo instance → tiêm dependency → các `*Aware` → `BeanPostProcessor` trước init → `@PostConstruct` → `BeanPostProcessor` sau init (tạo proxy AOP) → sẵn sàng → `@PreDestroy` khi tắt.
- **Vì sao:** Biết thứ tự này giải thích nhiều lỗi thật: gọi method `@Transactional` trong `@PostConstruct` không có transaction vì proxy chưa được tạo, và prototype bean không được gọi `@PreDestroy`.

### auto-configuration-hoat-dong-the-nao
- **Là gì:** Cơ chế Spring Boot tự cấu hình bean mặc định dựa trên thư viện có trong classpath và cấu hình của bạn.
- **Thế nào:** `@EnableAutoConfiguration` nạp danh sách class trong `AutoConfiguration.imports`; mỗi class có điều kiện như `@ConditionalOnClass`, `@ConditionalOnMissingBean`, `@ConditionalOnProperty`.
- **Vì sao:** Bỏ hàng trăm dòng cấu hình lặp lại nhưng vẫn cho bạn ghi đè: bean tự khai báo luôn thắng vì điều kiện "chưa có bean" không còn đúng.

### transactional-propagation-va-isolation
- **Là gì:** Propagation quy định method tham gia transaction đang có hay mở cái mới; isolation quy định một transaction thấy thay đổi của transaction khác tới mức nào.
- **Thế nào:** Proxy mở transaction trước method và commit/rollback sau; `REQUIRED` dùng chung, `REQUIRES_NEW` tạm dừng cái ngoài và dùng connection khác; isolation được đặt xuống database.
- **Vì sao:** Chọn sai propagation thì một lỗi nhỏ rollback cả nghiệp vụ hoặc ngược lại dữ liệu nửa vời; isolation là đánh đổi giữa tính đúng và độ đồng thời.

### aop-va-proxy
- **Là gì:** AOP tách các mối quan tâm chung (transaction, log, bảo mật, cache) ra khỏi code nghiệp vụ; Spring làm AOP bằng proxy.
- **Thế nào:** Spring bọc bean bằng proxy (JDK proxy theo interface hoặc CGLIB subclass); lời gọi từ ngoài đi qua proxy, proxy chạy advice rồi gọi method thật.
- **Vì sao:** Không phải lặp lại code mở transaction hay ghi log ở mọi method. Vì là proxy nên gọi nội bộ (`this.method()`), method `private`/`final` và class `final` không được áp dụng.

### n-1-query-trong-jpa-hibernate
- **Là gì:** Lỗi hiệu năng khi lấy N entity bằng một query rồi mỗi entity lại chạy thêm một query để lấy quan hệ, tổng cộng N + 1 query.
- **Thế nào:** Quan hệ lazy được nạp khi truy cập lần đầu, từng entity một. Sửa bằng `join fetch`, `@EntityGraph`, `@BatchSize`, hoặc truy vấn DTO lấy đúng cột cần.
- **Vì sao:** Mỗi query có chi phí round-trip tới database; 1.000 query nhỏ chậm hơn nhiều so với một query join, và lỗi này không thấy với dữ liệu test ít.

### xu-ly-loi-tap-trung
- **Là gì:** Một nơi duy nhất (`@RestControllerAdvice`) chuyển exception thành response lỗi thống nhất.
- **Thế nào:** Exception lan khỏi controller tới `HandlerExceptionResolver`; handler có kiểu exception cụ thể nhất được chọn, trả về status, mã lỗi và thông điệp.
- **Vì sao:** Client nhận một định dạng lỗi nhất quán, controller không bị lấp đầy bởi try-catch, và lỗi nội bộ (stack trace, SQL) không lộ ra ngoài.

### spring-security-voi-jwt
- **Là gì:** Xác thực stateless: client gửi token JWT có chữ ký ở mỗi request, server kiểm tra token thay vì giữ session.
- **Thế nào:** Một filter trong security filter chain đọc header `Authorization`, kiểm tra chữ ký, `exp`, `iss`, `aud`, rồi đặt `Authentication` vào `SecurityContext`; sau đó phân quyền theo role.
- **Vì sao:** Không cần lưu session dùng chung nên scale ngang dễ. Đổi lại token không thu hồi ngay được, nên dùng token sống ngắn kèm refresh token.

### cau-hinh-theo-moi-truong
- **Là gì:** Cùng một bản build chạy ở dev, staging, prod với cấu hình khác nhau qua profile, biến môi trường và secret manager.
- **Thế nào:** Spring Boot gộp nhiều nguồn theo thứ tự ưu tiên (tham số dòng lệnh > biến môi trường > `application-<profile>.yml` > `application.yml`); `@ConfigurationProperties` gắn chúng vào class có kiểu.
- **Vì sao:** Build một lần, chạy mọi nơi: thứ đã test chính là thứ lên prod. Secret không nằm trong code nên không lộ qua repository.

### circular-dependency
- **Là gì:** Bean A cần B và B lại cần A (trực tiếp hoặc qua chuỗi dài hơn).
- **Thế nào:** Với constructor injection, không bean nào tạo được trước bean kia nên Spring báo lỗi lúc khởi động; từ Spring Boot 2.6 vòng phụ thuộc bị cấm mặc định.
- **Vì sao:** Vòng phụ thuộc là dấu hiệu trách nhiệm bị chia sai; tách phần chung ra bean thứ ba hoặc dùng event làm thiết kế rõ hơn, còn `@Lazy` chỉ che vấn đề.

### luong-request-trong-spring-mvc
- **Là gì:** Đường đi của một HTTP request qua Spring MVC, với `DispatcherServlet` làm front controller.
- **Thế nào:** Filter → DispatcherServlet → HandlerMapping tìm method → Interceptor → ArgumentResolver/MessageConverter (JSON → object, validation) → controller → MessageConverter (object → JSON); lỗi đi tới `@ControllerAdvice`.
- **Vì sao:** Một điểm vào chung cho phép áp bảo mật, log, validation, chuyển đổi dữ liệu cho mọi endpoint, và biết thứ tự này giúp đặt logic đúng tầng (Filter, Interceptor hay AOP).

### spring-boot-khoi-dong-the-nao
- **Là gì:** Quá trình `SpringApplication.run` dựng ứng dụng: đọc cấu hình, tạo context, tạo bean, khởi động web server.
- **Thế nào:** Xác định loại ứng dụng → đọc cấu hình → tạo `ApplicationContext`, quét component, nạp auto-configuration → tạo singleton bean → khởi động Tomcat nhúng → phát `ApplicationReadyEvent`.
- **Vì sao:** Tạo sẵn mọi singleton lúc khởi động giúp lỗi cấu hình lộ ra ngay thay vì ở request đầu tiên, đổi lại khởi động chậm hơn.

### vong-doi-entity-jpa-lazy-loading-va-dirty-checking
- **Là gì:** Bốn trạng thái của entity: new, managed, detached, removed; cùng lazy loading và dirty checking của persistence context.
- **Thế nào:** Entity managed được chụp ảnh lúc nạp; khi flush Hibernate so với ảnh và sinh `UPDATE`. Quan hệ lazy là proxy, chỉ query khi truy cập và cần session còn mở.
- **Vì sao:** Code chỉ cần sửa field, không phải gọi `save()`, và chỉ nạp dữ liệu khi cần. Không hiểu điều này dễ gặp `LazyInitializationException` hoặc UPDATE ngoài ý muốn.

### hibernate-cache-l1-va-l2
- **Là gì:** L1 là persistence context của một session; L2 là cache dùng chung giữa các session, phải bật riêng.
- **Thế nào:** L1 trả cùng object cho cùng id trong một transaction; L2 lưu dữ liệu entity theo id trong provider (Ehcache, Redis…) và được kiểm tra trước khi xuống database.
- **Vì sao:** L1 bảo đảm một id ứng với đúng một object trong transaction và tránh query lặp; L2 giảm tải cho dữ liệu đọc nhiều ít đổi, nhưng thêm rủi ro dữ liệu cũ giữa các instance.

### bean-validation
- **Là gì:** Chuẩn khai báo ràng buộc dữ liệu bằng annotation (`@NotNull`, `@Size`, `@Email`…) và kiểm tra bằng validator (Hibernate Validator).
- **Thế nào:** `@Valid` trên request body khiến Spring kiểm tra trước khi gọi controller; lỗi thành `MethodArgumentNotValidException` và được `@ControllerAdvice` trả về 400.
- **Vì sao:** Từ chối dữ liệu sai ngay ở biên, quy tắc khai báo một chỗ dùng lại được, và lỗi trả về rõ field nào sai; database vẫn giữ ràng buộc vì API không phải đường vào duy nhất.

### hashmap-hashtable-concurrenthashmap
- **Là gì:** Bảng so sánh ba Map theo an toàn luồng, cách khoá, null và hiệu năng.
- **Thế nào:** HashMap không khoá; Hashtable `synchronized` mọi method; ConcurrentHashMap khoá theo bucket và có thao tác nguyên tử như `merge`, `computeIfAbsent`.
- **Vì sao:** Mỗi lời gọi an toàn chưa đủ: chuỗi "kiểm tra rồi ghi" vẫn có race, nên phải dùng thao tác nguyên tử của chính map.

### synchronized-volatile-reentrantlock-atomicinteger
- **Là gì:** Bảng so sánh bốn công cụ đồng bộ theo loại trừ, tính nhìn thấy, tính nguyên tử và timeout.
- **Thế nào:** Lock (synchronized, ReentrantLock) cho một thread vào vùng găng; volatile chỉ đẩy giá trị mới ra cho mọi thread; Atomic dùng CAS.
- **Vì sao:** Chọn công cụ nhẹ nhất đủ đúng: cờ dừng chỉ cần volatile, bộ đếm dùng Atomic, nhiều biến phải đổi cùng nhau mới cần lock.

### spring-transactional-required-requires-new-nested
- **Là gì:** So sánh ba kiểu propagation hay hỏi: REQUIRED, REQUIRES_NEW và NESTED.
- **Thế nào:** REQUIRED dùng chung một transaction; REQUIRES_NEW tạm dừng cái ngoài và mở cái mới trên connection khác; NESTED tạo savepoint trong cùng transaction.
- **Vì sao:** Quyết định phần nào được giữ khi phần khác lỗi: audit log cần sống sót dù nghiệp vụ rollback thì dùng REQUIRES_NEW; bước phụ được phép lỗi riêng thì NESTED.

### jdk-dynamic-proxy-va-cglib
- **Là gì:** Hai cách Spring tạo proxy lúc chạy: JDK dynamic proxy cài cùng interface, CGLIB tạo subclass của class.
- **Thế nào:** JDK proxy chuyển mọi lời gọi tới một `InvocationHandler`; CGLIB sinh bytecode lớp con và ghi đè các method không `final`.
- **Vì sao:** JDK proxy chỉ thấy method của interface; CGLIB không cần interface nên Spring Boot dùng mặc định, nhưng không bọc được class hay method `final`.

### singleton-va-prototype-bean
- **Là gì:** So sánh hai scope: singleton một instance cho cả container, prototype mỗi lần xin là một instance mới.
- **Thế nào:** Prototype được tạo mỗi lần `getBean` hoặc mỗi lần tiêm; Spring tạo và nối xong thì giao lại, không quản lý huỷ.
- **Vì sao:** Bean có trạng thái riêng cho mỗi lần dùng cần prototype; nhưng tiêm prototype vào singleton chỉ tạo một lần, nên phải dùng `ObjectProvider` hoặc `@Lookup`.

### so-sanh-chuyen-sau-java-va-spring-checked-va-unchecked-exception
- **Là gì:** So sánh checked và unchecked exception, nhấn vào hệ quả với `@Transactional`.
- **Thế nào:** Mặc định Spring rollback khi gặp `RuntimeException` và `Error`; checked exception thì vẫn commit trừ khi khai báo `rollbackFor`.
- **Vì sao:** Spring theo quy ước của EJB: checked exception được coi là tình huống nghiệp vụ đã dự tính, có thể xử lý, nên không tự huỷ dữ liệu. Không biết điều này thì dữ liệu sai vẫn được lưu.

### index-trong-mysql-hoat-dong-the-nao
- **Là gì:** Cấu trúc dữ liệu phụ giúp database tìm dòng mà không quét cả bảng; InnoDB dùng B+ tree.
- **Thế nào:** Primary key là clustered index: dòng dữ liệu nằm ở lá, sắp theo khoá. Secondary index lưu cột được index kèm primary key, nên thường phải tra thêm clustered index để lấy dòng (trừ khi index đã phủ đủ cột).
- **Vì sao:** B+ tree thấp (3–4 tầng cho hàng triệu dòng) nên chỉ vài lần đọc trang đĩa, và dữ liệu sắp xếp hỗ trợ cả tìm khoảng và `ORDER BY`. Đổi lại mỗi index làm chậm ghi và tốn chỗ.

### composite-index-va-quy-tac-leftmost-prefix
- **Là gì:** Index trên nhiều cột, ví dụ `(a, b, c)`, chỉ dùng được khi điều kiện bắt đầu từ cột trái nhất.
- **Thế nào:** Index sắp theo `a`, trong cùng `a` sắp theo `b`, rồi `c`; điều kiện bằng ở cột trước cho phép lọc tiếp cột sau, gặp điều kiện khoảng thì các cột sau không còn lọc được.
- **Vì sao:** Giống danh bạ sắp theo họ rồi tên: tìm theo họ thì nhanh, chỉ biết tên thì phải lật cả cuốn. Vì vậy cột so sánh bằng đặt trước, cột khoảng đặt sau.

### isolation-level-va-cac-hien-tuong-doc
- **Là gì:** Mức cô lập quy định transaction thấy thay đổi của transaction khác đến đâu, và cho phép hay chặn dirty read, non-repeatable read, phantom read.
- **Thế nào:** InnoDB dùng MVCC cho đọc thường (snapshot) và lock cho đọc khoá/ghi; REPEATABLE READ giữ một snapshot cả transaction và dùng next-key lock để chặn phantom khi khoá.
- **Vì sao:** Cô lập càng cao càng đúng nhưng càng nhiều khoá và chờ; chọn mức thấp nhất mà nghiệp vụ vẫn đúng để giữ độ đồng thời.

### deadlock-trong-db-xu-ly-the-nao
- **Là gì:** Hai transaction mỗi bên giữ khoá dòng mà bên kia cần, nên chờ nhau mãi.
- **Thế nào:** InnoDB phát hiện vòng chờ và rollback transaction "rẻ" hơn, trả lỗi 1213; ứng dụng phải thử lại. `SHOW ENGINE INNODB STATUS` cho biết deadlock gần nhất.
- **Vì sao:** Khoá cùng tài nguyên theo thứ tự khác nhau là đủ gây deadlock; khoá theo thứ tự cố định, transaction ngắn và index tốt (khoá ít dòng hơn) giảm hẳn khả năng xảy ra.

### phan-trang-bang-lon
- **Là gì:** Lấy dữ liệu từng trang trên bảng rất lớn mà không chậm dần theo số trang.
- **Thế nào:** Keyset pagination nhớ khoá dòng cuối trang trước và truy vấn `WHERE id > :last ORDER BY id LIMIT 20`, đi thẳng vào index thay vì `OFFSET`.
- **Vì sao:** `OFFSET n` vẫn phải đọc rồi bỏ n dòng, chi phí tăng theo độ sâu trang; dữ liệu thay đổi giữa hai lần gọi còn làm lặp hoặc sót dòng.

### khi-nao-dung-mongodb-thay-mysql
- **Là gì:** Lựa chọn giữa database quan hệ (bảng, schema chặt, join, transaction) và document store (document JSON lồng nhau, schema linh hoạt).
- **Thế nào:** Thiết kế MongoDB theo cách đọc: dữ liệu đọc cùng nhau thì nhúng vào một document, dữ liệu tăng không giới hạn hoặc dùng chung thì tham chiếu.
- **Vì sao:** Dữ liệu quan hệ cần ràng buộc và giao dịch chặt (tiền, tồn kho) hợp MySQL; dữ liệu đổi hình dạng, đọc cả khối một lần, ghi nhiều hợp MongoDB.

### cache-voi-redis
- **Là gì:** Lưu kết quả đọc nhiều trong Redis (bộ nhớ) để giảm tải database và giảm độ trễ.
- **Thế nào:** Cache-aside: đọc Redis trước, miss thì đọc database rồi ghi vào Redis kèm TTL; khi cập nhật thì ghi database rồi xoá key.
- **Vì sao:** Đọc từ bộ nhớ nhanh hơn database nhiều lần. Xoá thay vì cập nhật key để tránh hai lần ghi song song để lại giá trị cũ; TTL giới hạn thời gian dữ liệu có thể sai.

### distributed-lock-bang-redis
- **Là gì:** Khoá dùng chung giữa nhiều instance để chỉ một nơi xử lý một tài nguyên tại một thời điểm.
- **Thế nào:** `SET key owner NX PX ttl` tạo khoá có hạn; nhả khoá bằng script Lua kiểm tra đúng owner rồi mới xoá; Redisson tự gia hạn khi việc còn chạy.
- **Vì sao:** Lock trong JVM chỉ có tác dụng trong một instance. TTL chống treo khoá khi instance chết, còn kiểm tra owner chống xoá nhầm khoá người khác; với tính đúng tuyệt đối vẫn cần ràng buộc trong database.

### acid-va-mvcc
- **Là gì:** ACID là bốn bảo đảm của transaction (Atomicity, Consistency, Isolation, Durability); MVCC là cách giữ nhiều phiên bản dòng để đọc không chặn ghi.
- **Thế nào:** Undo log cho rollback và phiên bản cũ; redo log (ghi trước, fsync khi commit) cho độ bền; mỗi lần đọc chọn phiên bản đã commit theo snapshot của nó.
- **Vì sao:** Không có ACID thì lỗi giữa chừng để lại dữ liệu nửa vời. MVCC cho đọc và ghi đồng thời mà không khoá lẫn nhau, đổi lại phải giữ phiên bản cũ nên transaction dài làm phình undo log.

### replication-va-sharding
- **Là gì:** Replication sao chép toàn bộ dữ liệu sang nhiều node; sharding chia dữ liệu thành nhiều phần nằm trên các node khác nhau.
- **Thế nào:** Primary nhận ghi và gửi log thay đổi sang replica; sharding dùng shard key (hash hoặc khoảng) để quyết định dòng nằm ở shard nào.
- **Vì sao:** Replication tăng khả năng đọc và chịu lỗi nhưng không tăng khả năng ghi; khi một máy không ghi hoặc chứa nổi mới cần sharding, đổi lại join và transaction qua nhiều shard trở nên khó.

### cap-va-pacelc
- **Là gì:** CAP: khi mạng bị chia cắt, hệ phân tán phải chọn nhất quán (C) hoặc sẵn sàng (A). PACELC thêm: khi không có chia cắt, vẫn phải chọn độ trễ (L) hoặc nhất quán (C).
- **Thế nào:** Hệ CP từ chối trả lời khi không chắc có dữ liệu mới nhất; hệ AP vẫn trả lời và hợp nhất sau. Quorum với R + W > N cho phép chỉnh mức nhất quán theo từng thao tác.
- **Vì sao:** Node ở hai phía chia cắt không thể biết phía kia vừa ghi gì, nên không thể vừa trả lời mọi request vừa luôn đúng; chọn theo từng loại dữ liệu chứ không chọn một lần cho cả hệ.

### rate-limiting
- **Là gì:** Giới hạn số request một client được gửi trong một khoảng thời gian.
- **Thế nào:** Token bucket nạp token đều đặn, mỗi request tốn một token, hết thì trả 429 kèm `Retry-After`; nhiều instance thì đếm chung trong Redis bằng thao tác nguyên tử hoặc đặt ở API gateway.
- **Vì sao:** Bảo vệ service khỏi lạm dụng, client lỗi và bùng nổ tải, giữ công bằng giữa các khách hàng và chi phí hạ tầng trong tầm kiểm soát.

### cqrs-va-event-sourcing
- **Là gì:** CQRS tách mô hình ghi (command) và mô hình đọc (query); event sourcing lưu chuỗi sự kiện thay vì trạng thái cuối.
- **Thế nào:** Command ghi vào write model và phát event; projector cập nhật read model đã chuẩn bị sẵn cho truy vấn. Với event sourcing, trạng thái được dựng lại bằng cách phát lại event (kèm snapshot).
- **Vì sao:** Đọc và ghi có nhu cầu khác nhau (đọc nhiều, cần dữ liệu gộp sẵn), tách ra thì tối ưu và scale riêng được; event sourcing cho lịch sử và audit đầy đủ. Giá phải trả là nhất quán sau cùng và độ phức tạp.

### service-discovery-va-load-balancing
- **Là gì:** Service discovery giữ danh sách instance đang khoẻ của mỗi service; load balancing chia request cho các instance đó.
- **Thế nào:** Instance đăng ký khi khởi động và bị gỡ khi health check thất bại; client hoặc load balancer chọn instance theo round robin, least connections hoặc hash.
- **Vì sao:** Trong môi trường tự scale, instance sinh ra và mất đi liên tục, địa chỉ IP không cố định; không có discovery thì client không biết gọi ai và gọi vào instance đã chết.

### oauth2-va-openid-connect
- **Là gì:** OAuth2 là chuẩn uỷ quyền: người dùng cho app truy cập tài nguyên mà không đưa mật khẩu. OpenID Connect thêm lớp xác thực với ID token cho biết người dùng là ai.
- **Thế nào:** Authorization code flow: chuyển người dùng tới authorization server, đăng nhập và đồng ý, nhận code ngắn hạn, app đổi code lấy token ở kênh phía server (kèm PKCE), rồi gọi API bằng Bearer token.
- **Vì sao:** Mật khẩu chỉ đi tới một nơi tin cậy, quyền được giới hạn theo scope và thời gian, thu hồi được; tách code và token để token không đi qua URL trình duyệt.

### thiet-ke-rest-api-tot
- **Là gì:** Thiết kế API theo tài nguyên: URL là danh từ, method HTTP là hành động, status code và định dạng lỗi nhất quán.
- **Thế nào:** `GET /orders/{id}`, `POST /orders`; trả 201/400/404/409 đúng nghĩa; phân trang, lọc, idempotency key cho POST, và version (`/v1`) khi có thay đổi phá vỡ.
- **Vì sao:** Client đoán được cách dùng mà không đọc code, cache và proxy hiểu đúng ngữ nghĩa HTTP (GET an toàn, PUT idempotent), và API thay đổi được mà không làm hỏng client cũ.

### bao-mat-luong-du-lieu-secure-data-flow
- **Là gì:** Bảo vệ dữ liệu ở mọi chặng: khi truyền, khi lưu, khi ghi log và khi truy cập.
- **Thế nào:** HTTPS/TLS; xác thực (JWT/OAuth2) và phân quyền ở mọi endpoint; kiểm tra input; query tham số hoá; mã hoá dữ liệu nhạy cảm; che dữ liệu trong log; secret trong secret manager; rate limit.
- **Vì sao:** Một lớp bảo vệ duy nhất sẽ có lúc thủng; phòng thủ nhiều lớp (defense in depth) và quyền tối thiểu giới hạn thiệt hại khi một lớp bị vượt qua.

### goi-service-khac-bi-cham-hoac-chet-thi-sao
- **Là gì:** Các cơ chế chịu lỗi khi gọi service khác: timeout, retry, circuit breaker, bulkhead, fallback.
- **Thế nào:** Đặt timeout cho mọi lời gọi; retry có backoff và jitter chỉ với thao tác idempotent; circuit breaker mở mạch khi tỉ lệ lỗi vượt ngưỡng và trả fallback; bulkhead tách pool cho từng phụ thuộc.
- **Vì sao:** Không có timeout thì thread bị giữ chờ mãi và hết pool, lỗi của một service lan ra cả hệ thống (cascading failure); retry mù quáng còn làm service đang yếu sập hẳn.

### synchronous-hay-asynchronous-giua-cac-service
- **Là gì:** Hai cách service nói chuyện: đồng bộ (gọi và chờ kết quả, ví dụ REST) và bất đồng bộ (gửi message vào queue rồi đi tiếp).
- **Thế nào:** Đồng bộ dùng cho việc cần kết quả ngay; bất đồng bộ đưa việc vào queue, consumer xử lý theo tốc độ riêng, có retry và dead-letter queue.
- **Vì sao:** Chuỗi gọi đồng bộ cộng dồn độ trễ và nhân rủi ro lỗi; queue tách rời các service và hấp thụ tải đột biến, đổi lại là nhất quán sau cùng và phải xử lý message trùng.

### api-gateway-lam-gi
- **Là gì:** Cửa vào duy nhất cho client, đứng trước các service.
- **Thế nào:** Nhận request, xác thực, rate limit, ghi log, rồi định tuyến tới service phù hợp; có thể gộp hoặc chuyển đổi response.
- **Vì sao:** Các mối quan tâm chung làm một lần thay vì lặp lại ở mọi service, và client không cần biết cấu trúc bên trong. Gateway phải chịu tải cao và không chứa logic nghiệp vụ.

### tich-hop-voi-he-thong-co-san-enterprise-integration
- **Là gì:** Kết nối hệ thống của mình với hệ thống bên ngoài có sẵn (ngân hàng, ERP, đối tác) mà mình không kiểm soát.
- **Thế nào:** Định nghĩa interface theo model của mình và viết adapter (anti-corruption layer) chuyển đổi định dạng riêng của bên kia; thêm timeout, retry, log request/response và đối soát định kỳ.
- **Vì sao:** Hệ thống bên ngoài chậm, đổi format và lỗi theo cách riêng; adapter giữ thay đổi đó ở một chỗ, nghiệp vụ không bị phụ thuộc, và đổi đối tác chỉ cần adapter mới.

### theo-doi-he-thong-va-xu-ly-su-co-production
- **Là gì:** Observability: hiểu hệ thống đang làm gì qua log, metric và trace; cùng quy trình xử lý sự cố.
- **Thế nào:** Log có cấu trúc kèm correlation id; metric (tỉ lệ lỗi, độ trễ, độ dài queue) với alert; trace phân tán theo một request qua nhiều service. Khi có sự cố: giảm thiệt hại trước, tìm nguyên nhân gốc sau, rồi rút kinh nghiệm.
- **Vì sao:** Trong hệ phân tán không debug từng máy được; không có dữ liệu thì chỉ đoán. Giảm thiệt hại trước (rollback, tắt tính năng) vì người dùng đang bị ảnh hưởng mỗi phút.

### scale-mot-service-the-nao
- **Là gì:** Tăng khả năng xử lý của service: scale dọc (máy mạnh hơn) hoặc scale ngang (thêm instance).
- **Thế nào:** Service stateless sau load balancer, state đưa ra Redis/database; autoscale theo CPU hoặc độ dài queue; xử lý nút cổ chai database bằng index, cache, read replica, sharding theo thứ tự.
- **Vì sao:** Scale dọc có trần và là điểm lỗi duy nhất; scale ngang chỉ an toàn khi instance không giữ trạng thái và xử lý idempotent, nếu không thêm instance chỉ thêm lỗi trùng lặp.

### optimistic-va-pessimistic-locking
- **Là gì:** Hai cách chống ghi đè đồng thời: optimistic kiểm tra phiên bản lúc ghi, pessimistic khoá dòng ngay lúc đọc.
- **Thế nào:** Optimistic dùng cột `@Version`: `UPDATE … WHERE id = ? AND version = ?`, không dòng nào bị đổi thì báo xung đột. Pessimistic dùng `SELECT … FOR UPDATE`, transaction khác phải chờ.
- **Vì sao:** Xung đột hiếm thì optimistic không tốn khoá và không chặn ai; xung đột thường xuyên (hàng nóng) thì thử lại liên tục tốn hơn chờ khoá, nên dùng pessimistic hoặc một câu UPDATE nguyên tử.

### sqs-rabbitmq-va-kafka
- **Là gì:** Ba hệ thống messaging: SQS là queue được quản lý, RabbitMQ là message broker định tuyến linh hoạt, Kafka là log phân tán lưu message lâu.
- **Thế nào:** SQS và RabbitMQ xoá message sau khi consumer ack; Kafka giữ message theo retention, consumer tự nhớ offset, thứ tự được giữ trong từng partition.
- **Vì sao:** Chọn theo nhu cầu: job nền đơn giản thì queue; định tuyến phức tạp thì broker; nhiều nơi đọc cùng luồng sự kiện, đọc lại và throughput cao thì Kafka. Cả ba thường chỉ bảo đảm at-least-once, nên consumer phải idempotent.

### mysql-va-mongodb
- **Là gì:** So sánh database quan hệ và document store theo mô hình dữ liệu, quan hệ, transaction và cách scale.
- **Thế nào:** MySQL chuẩn hoá thành bảng và JOIN; MongoDB nhúng dữ liệu đọc cùng nhau vào một document và tham chiếu phần dùng chung; MongoDB có sharding sẵn.
- **Vì sao:** Dữ liệu cần ràng buộc chặt và cập nhật nhiều bản ghi trong một giao dịch hợp MySQL; dữ liệu lồng nhau, đổi cấu trúc thường xuyên, đọc theo cả khối hợp MongoDB.

### giao-tiep-dong-bo-va-bat-dong-bo-giua-service
- **Là gì:** Bảng so sánh gọi đồng bộ (REST) và bất đồng bộ (queue) giữa các service.
- **Thế nào:** Đồng bộ: người gọi chờ, cả hai phải cùng sống. Bất đồng bộ: message nằm trong queue cho tới khi consumer xử lý; ghi database và gửi event cùng lúc thì dùng outbox.
- **Vì sao:** Ghi database rồi gửi message là hai hệ thống riêng, có thể một cái thành công một cái thất bại; outbox đưa event vào cùng transaction với dữ liệu nên không bao giờ lệch.

### unit-test-va-integration-test
- **Là gì:** Unit test kiểm tra một class với phụ thuộc giả lập; integration test kiểm tra nhiều tầng chạy cùng nhau với hạ tầng thật hoặc gần thật.
- **Thế nào:** Unit test dùng JUnit + Mockito, chạy trong mili giây; integration test dùng `@SpringBootTest`/`@DataJpaTest` với Testcontainers chạy database thật.
- **Vì sao:** Unit test nhanh nên chạy liên tục và chỉ đúng chỗ sai logic; integration test bắt lỗi cấu hình, query và mapping mà mock không thể thấy. Kết hợp theo hình kim tự tháp: nhiều unit, ít integration.

### kafka
- **Là gì:** Nền tảng event streaming dạng log phân tán: message được ghi nối tiếp vào topic và giữ lại theo thời gian cấu hình.
- **Thế nào:** Topic chia thành partition; producer chọn partition theo key; mỗi consumer group đọc độc lập và tự lưu offset; mỗi partition chỉ một consumer trong nhóm đọc.
- **Vì sao:** Ghi tuần tự lên đĩa và chia partition cho throughput rất cao; giữ message cho phép nhiều hệ thống đọc cùng một luồng sự kiện và đọc lại khi cần, điều mà queue xoá sau khi xử lý không làm được.

### saga-va-outbox
- **Là gì:** Saga giữ nhất quán cho một nghiệp vụ trải qua nhiều service bằng chuỗi bước commit riêng kèm bước bù trừ; outbox bảo đảm lưu dữ liệu và phát event không bao giờ lệch nhau.
- **Thế nào:** Mỗi bước commit cục bộ; lỗi ở bước sau thì chạy compensating action cho các bước trước (choreography qua event hoặc orchestration qua bộ điều phối). Outbox ghi event vào bảng trong cùng transaction, job riêng đọc và gửi lên broker.
- **Vì sao:** Two-phase commit qua nhiều service chậm, khoá lâu và phụ thuộc mọi bên cùng sống; saga chấp nhận nhất quán sau cùng để mỗi service độc lập. Ghi DB và gửi message là hai hệ thống, không có outbox thì một bên có thể thất bại.

### spring-transactional
- **Là gì:** Annotation khai báo ranh giới transaction của Spring trên method hoặc class.
- **Thế nào:** Proxy mở transaction trước method, commit khi xong, rollback khi gặp `RuntimeException`/`Error`; propagation quyết định dùng chung hay mở transaction mới.
- **Vì sao:** Tách quản lý transaction khỏi code nghiệp vụ. Vì đi qua proxy nên gọi nội bộ và method `private` không có transaction; và việc gửi ra ngoài (API, message) trong transaction không rollback được nên phải đặt ngoài hoặc dùng outbox.

### testing-chuan-bi-mot-cau-ngan-phong-khi-bi-hoi
- **Là gì:** Chiến lược kiểm thử cho service Java: unit test cho logic, integration test cho các tầng chạy cùng nhau.
- **Thế nào:** JUnit 5 + Mockito cho unit test; Spring Boot Test, `@DataJpaTest` và Testcontainers cho API và database thật; chạy tự động trong CI ở mỗi thay đổi.
- **Vì sao:** Test tự động cho phép sửa và refactor tự tin, bắt lỗi trước khi lên production, và đóng vai trò tài liệu sống mô tả hành vi mong đợi.

### distributed-lock-dung-gi-instance-giu-lock-bi-crash-thi-sao
- **Là gì:** Khoá chung giữa nhiều instance, và cách xử lý khi instance đang giữ khoá bị chết.
- **Thế nào:** Bảng lock có unique constraint trên business key cùng owner và thời hạn (lease); chỉ một insert thành công; nhả khoá trong `finally`; khoá hết hạn thì worker khác được lấy lại.
- **Vì sao:** Process bị kill thì `finally` không bao giờ chạy, nên khoá không có thời hạn sẽ bị giữ mãi; unique constraint của database bảo đảm tính loại trừ ngay cả khi hai instance thử cùng lúc.

### idempotency-cho-sqs-message
- **Là gì:** Xử lý cùng một message nhiều lần vẫn cho kết quả như một lần.
- **Thế nào:** Mỗi message có idempotency key; key được insert vào bảng có unique constraint trong cùng transaction với cập nhật nghiệp vụ; trùng key thì bỏ qua. Trạng thái processing/done cho phép thử lại message bị kẹt.
- **Vì sao:** SQS và hầu hết broker chỉ bảo đảm giao ít nhất một lần, nên message trùng là chuyện bình thường; "kiểm tra rồi xử lý" vẫn có race, unique constraint mới là lớp chặn cuối.

### transactional-goi-noi-bo-trong-cung-class
- **Là gì:** Tình huống method A gọi method B có `@Transactional` trong cùng một class, và annotation của B không có tác dụng.
- **Thế nào:** Lời gọi từ ngoài đi qua proxy nên có transaction; `this.b()` gọi thẳng object thật, bỏ qua proxy. Sửa bằng cách tách B sang bean khác, hoặc dùng `TransactionTemplate`.
- **Vì sao:** Spring áp transaction bằng proxy bọc ngoài bean, không sửa bytecode của class, nên chỉ lời gọi đi qua proxy mới được chặn để mở transaction.

### cau-hoi-ky-thuat-da-luyen-optimistic-va-pessimistic-locking
- **Là gì:** Câu trả lời mẫu so sánh optimistic locking (kiểm tra version lúc ghi) và pessimistic locking (khoá dòng lúc đọc).
- **Thế nào:** Optimistic: update kèm điều kiện version, thất bại thì nạp lại và thử lại. Pessimistic: `SELECT … FOR UPDATE`, transaction khác chờ tới khi commit. Hàng tranh chấp nhiều: một câu UPDATE có điều kiện.
- **Vì sao:** Chọn theo mức xung đột: hiếm thì optimistic không tốn khoá; nhiều thì thử lại dồn dập tốn hơn chờ khoá.

### sqs-va-kafka
- **Là gì:** So sánh một queue được quản lý (SQS) và một log sự kiện phân tán (Kafka).
- **Thế nào:** SQS: một consumer xử lý rồi xoá message, standard queue không giữ thứ tự, FIFO giữ thứ tự theo nhóm. Kafka: giữ message theo retention, mỗi consumer group có offset riêng, thứ tự theo partition.
- **Vì sao:** Job nền một nơi xử lý thì queue đơn giản, không phải vận hành; nhiều service cần cùng luồng sự kiện, cần đọc lại hoặc throughput rất cao thì log như Kafka phù hợp hơn.

### thiet-ke-inventory-service-chong-ban-vuot
- **Là gì:** Thiết kế dịch vụ tồn kho bảo đảm không bán quá số hàng có, kể cả khi nhiều đơn đặt cùng lúc.
- **Thế nào:** Ba bảng: stock (tồn và số đã giữ, có version), reservation (đơn giữ bao nhiêu), stock movement (mọi thay đổi để đối soát). Giữ hàng bằng cập nhật có điều kiện hoặc kiểm tra version; hết lượt thử thì đơn chuyển sang chờ hàng.
- **Vì sao:** "Đọc tồn rồi trừ" ở hai request song song sẽ cùng thấy đủ hàng và cùng trừ; điều kiện phải nằm trong chính câu UPDATE nguyên tử. Bảng movement giúp kiểm tra và sửa khi số liệu lệch.

### khach-bam-dat-hang-hai-lan
- **Là gì:** Chống tạo đơn trùng khi người dùng bấm nhiều lần hoặc client tự thử lại.
- **Thế nào:** Client tạo một idempotency key cho mỗi lần đặt và gửi lại cùng key khi thử lại; server insert key vào bảng unique trong cùng transaction tạo đơn; trùng key thì trả lại đơn cũ, cùng key khác nội dung thì báo conflict.
- **Vì sao:** Mạng có thể mất response sau khi server đã xử lý, nên client không biết đơn đã tạo chưa và sẽ thử lại; khoá nút ở frontend không chặn được retry hay request gửi trực tiếp.

### ai-doc-du-lieu-mysql-an-toan-the-nao
- **Là gì:** Cách cho một công cụ AI đọc dữ liệu nghiệp vụ mà không làm lộ hoặc sửa dữ liệu.
- **Thế nào:** AI chạy trong mạng nội bộ, chỉ gọi vài API backend chỉ đọc với user database chỉ có quyền đọc; API áp quyền của người dùng và ghi log mọi lời gọi.
- **Vì sao:** Mô hình AI có thể bị dẫn dắt làm việc ngoài ý muốn (prompt injection) hoặc trả lời sai; giới hạn quyền ở tầng hạ tầng chứ không tin vào lời dặn trong prompt, nên dù AI làm gì cũng không sửa được và không vượt quá quyền người dùng.

### microservices-mot-buoc-loi-thi-giu-du-lieu-nhat-quan-the-nao
- **Là gì:** Giữ dữ liệu nhất quán khi một nghiệp vụ đi qua nhiều service mà một bước giữa chừng bị lỗi.
- **Thế nào:** Không dùng distributed transaction; bước lỗi được thử lại idempotent, quá số lần thì lưu lại để đối soát; hướng hoàn thiện là saga với bước bù trừ và outbox để không mất event.
- **Vì sao:** Mỗi service có database riêng nên không có một transaction chung; chấp nhận nhất quán sau cùng nhưng phải có đường đưa dữ liệu về đúng (retry, bù trừ, đối soát).

### api-tra-loi-500-ngay-sau-khi-deploy
- **Là gì:** Lỗi 5xx tăng đúng sau một lần deploy: gần như chắc chắn do thay đổi trong bản mới (code, cấu hình, migration, thư viện).
- **Thế nào:** Xác nhận ảnh hưởng theo phiên bản → rollback → lấy trace id của một request lỗi → đọc stack trace → so sánh diff của bản deploy.
- **Vì sao:** Mỗi phút debug trên production là một phút khách bị lỗi; rollback trả lại trạng thái đã biết là tốt rồi mới tìm nguyên nhân.

### api-ngay-cang-cham-dan
- **Là gì:** Độ trễ tăng dần theo giờ hoặc ngày và khỏi sau khi restart: có thứ gì đó tích luỹ trong process.
- **Thế nào:** Xem xu hướng heap sau GC, thời gian GC, số thread, số connection đang dùng; heap tăng mãi → heap dump; một query chậm dần → `EXPLAIN`.
- **Vì sao:** Restart chỉ xoá triệu chứng; rò rỉ bộ nhớ, connection hay cache không giới hạn sẽ quay lại và nhanh hơn khi traffic tăng.

### do-tre-cao-nhung-cpu-van-thap
- **Là gì:** Request chậm nhưng máy rảnh: thời gian bị tốn vào việc chờ, không phải tính toán.
- **Thế nào:** Dùng trace tách thời gian theo span; xem Hikari `pending` và acquire time; thread dump tìm thread `WAITING`/`BLOCKED`; xem lock ở database.
- **Vì sao:** Biết đang chờ cái gì (pool, DB, service ngoài, lock) mới chọn đúng cách sửa; thêm máy không giúp khi mọi máy cùng chờ một database.

### cpu-len-100
- **Là gì:** Một service dùng hết CPU, có thể do code (vòng lặp, regex, xử lý dữ liệu lớn), do GC, hoặc do traffic tăng thật.
- **Thế nào:** Kiểm tra GC trước; tìm thread nóng bằng `top -H` + thread dump hoặc async-profiler/JFR; xem traffic theo client.
- **Vì sao:** GC cao là vấn đề bộ nhớ, code nóng cần tối ưu, traffic thật cần scale: ba cách sửa khác nhau cho cùng một triệu chứng.

### outofmemoryerror-va-ro-ri-bo-nho
- **Là gì:** JVM không cấp phát thêm được bộ nhớ; thông báo cho biết vùng nào hết: heap, metaspace, native thread, hoặc container bị kill.
- **Thế nào:** Bật sẵn `HeapDumpOnOutOfMemoryError`, mở dump bằng Eclipse MAT, xem dominator tree và đường tới GC root của object giữ nhiều nhất.
- **Vì sao:** Tăng `-Xmx` chỉ làm chậm lần sập tiếp theo nếu là rò rỉ; phải tìm ai đang giữ tham chiếu.

### het-connection-trong-pool-database
- **Là gì:** Mọi connection trong pool đang bị giữ, request mới chờ tới `connectionTimeout` rồi lỗi.
- **Thế nào:** Xem Hikari active/pending, bật `leakDetectionThreshold`, đọc thread dump; sửa bằng cách rút ngắn thời gian giữ connection (không gọi HTTP trong transaction, query nhanh hơn).
- **Vì sao:** Pool cạn thường do giữ lâu chứ không phải pool nhỏ; tăng pool có thể chỉ chuyển áp lực sang database.

### query-cham-va-database-len-100-cpu
- **Là gì:** Database quá tải vì một vài query tốn kém: thiếu index, N+1, hoặc kế hoạch thực thi sai.
- **Thế nào:** `SHOW PROCESSLIST` và `performance_schema` theo tổng chi phí → kill query chạy quá lâu → `EXPLAIN` → thêm index hoặc sửa query.
- **Vì sao:** Database dùng chung cho mọi API, nên một query xấu làm chậm toàn hệ thống; phải xem tổng chi phí, không chỉ query chậm nhất.

### hang-doi-bi-don-consumer-cham-message-vao-dlq
- **Là gì:** Hàng đợi tăng vì xử lý chậm hơn tốc độ vào; message lỗi nhiều lần bị chuyển sang dead-letter queue.
- **Thế nào:** So tốc độ vào và ra, theo dõi tuổi message cũ nhất; đọc mẫu message trong DLQ, phân biệt lỗi tạm thời (redrive) và lỗi dữ liệu (sửa trước).
- **Vì sao:** Scale consumer mù quáng có thể làm sập tài nguyên phía sau; retry lỗi dữ liệu chỉ lãng phí. Consumer idempotent để xử lý lại an toàn.

### retry-storm-va-loi-day-chuyen
- **Là gì:** Một service chậm kéo các service gọi nó cạn thread, còn retry đồng loạt nhân traffic lên đúng lúc nó yếu nhất.
- **Thế nào:** Timeout theo tầng (trong ngắn hơn ngoài), retry giới hạn với backoff + jitter ở một tầng, circuit breaker, bulkhead, fallback.
- **Vì sao:** Không có giới hạn thì lỗi cục bộ lan ra toàn hệ thống; fail fast giữ phần còn lại sống được.

### mot-nguoi-dung-thay-du-lieu-sai-hoac-cua-nguoi-khac
- **Là gì:** Dữ liệu sai người hoặc sai giá trị, thường do trạng thái dùng chung: cache key thiếu user/tenant, ThreadLocal không xoá, field trong bean singleton.
- **Thế nào:** Coi là sự cố bảo mật nếu có thể lộ dữ liệu; tắt cache hoặc tính năng; lấy trace của request đó; tìm trạng thái dùng chung giữa các thread.
- **Vì sao:** Lỗi chỉ xuất hiện khi có tải và rất khó tái hiện; mất niềm tin và có thể vi phạm quy định về dữ liệu cá nhân.

### api-ben-thu-ba-thinh-thoang-timeout
- **Là gì:** Một phần nhỏ lời gọi tới bên ngoài bị timeout; với thao tác ghi, kết quả là "chưa biết" chứ không phải "thất bại".
- **Thế nào:** Đo p99 và loại timeout; đặt timeout theo số liệu, retry có giới hạn cho thao tác idempotent, circuit breaker; idempotency key, tra trạng thái và đối soát cho thao tác ghi.
- **Vì sao:** Retry mù quáng thao tác ghi có thể tạo giao dịch trùng; không có timeout thì service ngoài chậm sẽ chiếm hết thread của mình.

### viet-postmortem-va-phong-ngua-lap-lai
- **Là gì:** Tài liệu sau sự cố: ảnh hưởng, dòng thời gian, nguyên nhân gốc, bài học và việc cần làm có người phụ trách.
- **Thế nào:** Viết không đổ lỗi trong vài ngày, dựng dòng thời gian từ dữ liệu, hỏi "vì sao" tới tầng hệ thống, theo dõi việc cần làm tới khi xong.
- **Vì sao:** Không có postmortem thì cùng một sự cố sẽ lặp lại; đổ lỗi khiến mọi người giấu thông tin.

### modular-monolith-hay-microservices
- **Là gì:** Modular monolith là một ứng dụng deploy một lần nhưng chia module nghiệp vụ rõ ràng; microservices là nhiều service deploy và chạy độc lập.
- **Thế nào:** Bắt đầu bằng module có API nội bộ và dữ liệu riêng; tách thành service khi có lý do cụ thể: đội độc lập, scale khác nhau, cô lập lỗi.
- **Vì sao:** Microservices thêm chi phí mạng, nhất quán và vận hành; tách quá sớm khi ranh giới chưa ổn định thì sẽ phải tách lại.

### chia-ranh-gioi-service-the-nao
- **Là gì:** Quyết định mỗi service sở hữu nghiệp vụ và dữ liệu nào.
- **Thế nào:** Chia theo năng lực nghiệp vụ và bounded context, mỗi service một đội; kiểm tra bằng câu hỏi "một thay đổi thường chạm bao nhiêu service".
- **Vì sao:** Ranh giới sai tạo ra service nói chuyện liên tục, phải deploy cùng nhau: tốn chi phí microservices mà không có độc lập.

### strangler-fig-tach-dan-he-thong-cu
- **Là gì:** Mẫu chuyển đổi dần: hệ thống mới bọc quanh và thay từng phần hệ thống cũ cho tới khi cũ không còn gì.
- **Thế nào:** Đặt gateway phía trước, tách từng chức năng, chuyển traffic dần, chạy shadow để so sánh, xoá code cũ khi không còn ai gọi.
- **Vì sao:** Viết lại một lần rất rủi ro và lâu không có giá trị; từng bước nhỏ thì đảo ngược được và có giá trị sớm.

### database-per-service-va-database-dung-chung
- **Là gì:** Mỗi service sở hữu dữ liệu riêng, bên ngoài chỉ truy cập qua API hoặc event.
- **Thế nào:** Schema riêng cho từng service; truy vấn ghép qua tầng API hoặc read model; nhất quán qua saga và outbox.
- **Vì sao:** Database dùng chung biến schema thành hợp đồng chung, đổi một cột làm hỏng service khác và mất khả năng deploy độc lập.

### bounded-context-va-ubiquitous-language
- **Là gì:** Ranh giới trong đó mỗi khái niệm có một nghĩa duy nhất, với ngôn ngữ chung giữa dev và nghiệp vụ.
- **Thế nào:** Tìm chỗ ngôn ngữ thay đổi qua event storming; mỗi context một mô hình riêng; context nói chuyện qua API hoặc event có chuyển đổi.
- **Vì sao:** Một mô hình chung cho mọi nơi trở nên khổng lồ và khiến các đội dẫm chân nhau.

### aggregate-entity-va-value-object
- **Là gì:** Entity có danh tính; value object định nghĩa bằng giá trị và bất biến; aggregate là cụm đối tượng được bảo vệ bởi một gốc.
- **Thế nào:** Mọi thay đổi đi qua aggregate root để giữ bất biến; một transaction sửa một aggregate; tham chiếu aggregate khác bằng id.
- **Vì sao:** Bất biến nghiệp vụ nằm ở một chỗ thay vì rải khắp các service, và transaction giữ nhỏ.

### hexagonal-architecture-trong-spring
- **Là gì:** Ports and adapters: nghiệp vụ ở trung tâm định nghĩa port; adapter ở rìa nối với REST, message, database, service ngoài.
- **Thế nào:** Package `domain`, `application` (use case, port), `adapter/in`, `adapter/out`; phụ thuộc hướng vào trong; ArchUnit kiểm tra ranh giới.
- **Vì sao:** Test nghiệp vụ không cần Spring hay database, và đổi công nghệ chỉ cần thay adapter.

### layered-hay-hexagonal
- **Là gì:** Hai cách tổ chức code: theo tầng trên xuống, hoặc theo nghiệp vụ ở trung tâm với các port.
- **Thế nào:** Chọn theo từng module: CRUD giữ layered, module lõi nhiều quy tắc và nhiều tích hợp dùng hexagonal.
- **Vì sao:** Mỗi kiểu có chi phí; kiến trúc nên tương xứng với độ phức tạp, không theo trào lưu.

### event-va-command-khac-gi-nhau
- **Là gì:** Command là yêu cầu làm một việc, gửi tới một người nhận, có thể bị từ chối; event là thông báo việc đã xảy ra, ai nghe cũng được.
- **Thế nào:** Đặt tên command ở thể mệnh lệnh (`ReserveStock`), event ở thì quá khứ (`StockReserved`); event mang đủ dữ liệu cần thiết.
- **Vì sao:** Dùng event để giảm phụ thuộc giữa service; dùng command khi bên gửi thật sự cần một người nhận thực hiện.

### choreography-hay-orchestration
- **Là gì:** Hai cách điều phối quy trình nhiều bước: các service tự phản ứng với event, hoặc một orchestrator gửi lệnh và giữ trạng thái.
- **Thế nào:** Choreography cho luồng 2–3 bước; orchestration (state machine, workflow engine) cho quy trình dài có bù trừ.
- **Vì sao:** Choreography lỏng nhưng khó nhìn toàn luồng; orchestration rõ ràng nhưng orchestrator biết về mọi bước.

### thay-doi-schema-cua-event
- **Là gì:** Event là hợp đồng công khai; thay đổi định dạng phải không làm hỏng consumer cũ hay event cũ.
- **Thế nào:** Chỉ thêm field tuỳ chọn có mặc định; consumer bỏ qua field lạ; thay đổi phá vỡ thì ra phiên bản mới và phát song song; schema registry kiểm tra trong CI.
- **Vì sao:** Producer và consumer deploy ở thời điểm khác nhau, và event cũ có thể được phát lại sau nhiều tháng.

### eventual-consistency-o-ui-va-api
- **Là gì:** Khoảng thời gian ngắn các phần hệ thống chưa thống nhất sau một thay đổi đi qua event.
- **Thế nào:** API trả `202` + trạng thái; UI dùng kết quả trong response; đẩy trạng thái cuối qua WebSocket hoặc polling; dữ liệu phải chính xác thì đọc từ nguồn chính.
- **Vì sao:** Người dùng thấy dữ liệu "biến mất" sẽ bấm lại hoặc báo lỗi; thiết kế UI và API phải tính tới độ trễ đó.

### khung-tra-loi-cau-system-design
- **Là gì:** Một trình tự cố định để trả lời câu thiết kế hệ thống trong 45 phút.
- **Thế nào:** Yêu cầu → ước lượng → API → dữ liệu → thiết kế tổng quan → đào sâu điểm nghẽn → đánh đổi; nói to suy nghĩ và hỏi lại ở mỗi bước.
- **Vì sao:** Người phỏng vấn chấm cách suy luận và đánh đổi; khung giúp không bỏ sót và không nhảy vào vẽ quá sớm.

### system-design-he-thong-dat-hang-va-thanh-toan
- **Là gì:** Thiết kế luồng đặt hàng: giữ hàng, thanh toán, xác nhận, với các service đơn hàng, tồn kho, thanh toán, thông báo.
- **Thế nào:** Giữ hàng bằng update nguyên tử có điều kiện, thanh toán với idempotency key, saga + outbox giữa service, read model cho phần đọc.
- **Vì sao:** Ba điều bắt buộc: không bán vượt, không trừ tiền hai lần, không mất đơn.

### system-design-notification-service
- **Là gì:** Service nhận yêu cầu thông báo và gửi qua email, SMS, push theo tuỳ chọn của người dùng.
- **Thế nào:** Hàng đợi vào → kiểm tra tuỳ chọn, template, chống trùng → hàng đợi riêng theo kênh và ưu tiên → worker có rate limit, retry, DLQ.
- **Vì sao:** Gửi chậm hoặc nhà cung cấp lỗi không được làm chậm nghiệp vụ, và mã OTP không được nằm sau email khuyến mãi.

### system-design-url-shortener
- **Là gì:** Dịch vụ tạo link ngắn và chuyển hướng, đọc nhiều hơn ghi khoảng 100 lần.
- **Thế nào:** id duy nhất + base62 làm mã; lưu key-value theo mã; cache và CDN cho đường chuyển hướng; thống kê click qua hàng đợi.
- **Vì sao:** Đường chuyển hướng là điểm nóng cần cực nhanh; mã sinh từ id không trùng nên không phải kiểm tra lại.
