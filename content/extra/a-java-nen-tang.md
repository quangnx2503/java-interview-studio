<!-- after: Java core -->
## Java nền tảng bổ sung

Các câu Java cơ bản nhưng hay bị hỏi sâu: contract của `equals`, stream, ThreadLocal, deadlock, pattern và SOLID. Mỗi câu có câu hỏi tiếng Anh, đáp án mẫu tiếng Việt và tiếng Anh, điểm cần nhớ và câu đào sâu.

### equals và hashCode contract

**Q:** What is the contract between equals and hashCode?

**Trả lời:** Hai object bằng nhau theo `equals` thì bắt buộc có cùng `hashCode`. Chiều ngược lại không bắt buộc: hai object khác nhau vẫn có thể trùng hash. Vì vậy ghi đè `equals` thì phải ghi đè cả `hashCode`. Nếu không, HashMap và HashSet sẽ không tìm thấy object, vì chúng chọn bucket theo hash trước rồi mới gọi `equals` bên trong bucket đó.

*"If two objects are equal by equals, they must return the same hashCode. The reverse isn't required: different objects can share a hash code. So if I override equals, I must override hashCode too. Otherwise HashMap and HashSet can't find the object, because they pick the bucket by hash code first and only call equals inside that bucket."*

```java
class Money {
    final long amount; final String currency;

    @Override public boolean equals(Object o) {
        if (this == o) return true;
        if (!(o instanceof Money m)) return false;
        return amount == m.amount && currency.equals(m.currency);
    }
    @Override public int hashCode() { return Objects.hash(amount, currency); }
}
```

| Quy tắc của `equals` | Ý nghĩa |
| --- | --- |
| Reflexive | `x.equals(x)` luôn đúng |
| Symmetric | `x.equals(y)` thì `y.equals(x)` |
| Transitive | `x=y` và `y=z` thì `x=z` |
| Consistent | Kết quả không đổi nếu object không đổi |
| Null | `x.equals(null)` luôn sai |

Cần nhớ: field nào dùng trong `equals` thì phải có trong `hashCode`. Nếu object làm key, đừng đưa field có thể thay đổi vào hai hàm này.

**Câu đào sâu:**

- *What happens if I override `equals` but not `hashCode`?* → Two equal objects can get different hash codes and land in different buckets. So `set.contains(new Money(...))` returns false, and a `HashMap` stores duplicates.
  VI: Hai object bằng nhau có thể có hash khác nhau nên rơi vào hai bucket khác nhau. Khi đó `set.contains(new Money(...))` trả về false và `HashMap` lưu trùng.
- *Is `hashCode` required to be unique?* → No. Equal objects need equal hashes, but unequal objects may collide. A collision only costs speed.
  VI: Không. Object bằng nhau phải cùng hash, còn object khác nhau vẫn được phép trùng hash. Trùng hash chỉ làm chậm hơn, không sai.
- *Why is `instanceof` vs `getClass()` in `equals` a design choice?* → `instanceof` keeps symmetry with subclasses that add no state, but breaks it if a subclass adds fields. `getClass()` is stricter and safe, but a subclass is then never equal to its parent.
  VI: `instanceof` giữ được tính đối xứng với lớp con không thêm field, nhưng phá nó khi lớp con thêm field. `getClass()` chặt hơn và an toàn, đổi lại lớp con không bao giờ bằng lớp cha.
- *How do records and Lombok `@EqualsAndHashCode` help, and what is the risk?* → Both generate the pair from the fields, so they stay consistent. The risk is with JPA entities: including lazy collections, or a database-generated id that is null before saving.
  VI: Cả hai sinh `equals` và `hashCode` từ cùng các field nên luôn khớp nhau. Rủi ro nằm ở entity JPA: dính collection lazy, hoặc id do DB sinh nên còn null trước khi lưu.
- *What breaks if a mutable key is changed after being put into a HashSet?* → Its stored bucket no longer matches its new hash, so `contains` and `remove` fail and the element leaks.
  VI: Bucket đang chứa nó không còn khớp với hash mới, nên `contains` và `remove` đều thất bại và phần tử bị "kẹt" lại trong set.

### Stream API

**Q:** How does the Stream API work?

**Trả lời:** Stream là một pipeline chạy trên nguồn dữ liệu: không hoặc nhiều thao tác trung gian lazy như `filter`, `map`, rồi đúng một thao tác kết thúc như `collect` hay `forEach` để bắt đầu chạy. Stream không lưu dữ liệu và chỉ dùng được một lần. Parallel stream chia việc lên ForkJoinPool chung, chỉ có lợi với dữ liệu lớn, tính toán nặng CPU và không dùng chung state.

*"A stream is a pipeline over a data source. It has zero or more lazy intermediate operations, like filter and map, and one terminal operation, like collect or forEach, that starts the work. Streams don't store data and can be used only once. A parallel stream splits the work over the common ForkJoinPool, which only helps for large, CPU-bound data with no shared state."*

```java
List<String> names = orders.stream()
    .filter(o -> o.getTotal() > 100)      // lazy
    .map(Order::getCustomerName)          // lazy
    .distinct()
    .sorted()
    .collect(Collectors.toList());         // terminal: chỉ lúc này mới chạy

Map<String, Long> perCustomer = orders.stream()
    .collect(Collectors.groupingBy(Order::getCustomerName, Collectors.counting()));
```

| Loại | Ví dụ | Đặc điểm |
| --- | --- | --- |
| Intermediate | `filter`, `map`, `sorted`, `distinct` | Lazy, trả về stream |
| Terminal | `collect`, `forEach`, `reduce`, `count` | Chạy pipeline, dùng stream một lần |
| Short-circuit | `findFirst`, `anyMatch`, `limit` | Dừng sớm |

Cần nhớ: không có thao tác kết thúc thì không có gì chạy. Mỗi phần tử đi hết pipeline rồi mới đến phần tử kế tiếp, chứ không chạy hết `filter` rồi mới tới `map`.

**Câu đào sâu:**

- *What does it mean that streams are lazy?* → Intermediate operations only describe the work. Nothing runs until a terminal operation, and each element flows through the whole pipeline one at a time, which also allows short-circuiting.
  VI: Thao tác trung gian chỉ mô tả việc cần làm. Chưa có thao tác kết thúc thì chưa chạy gì, và từng phần tử đi qua cả pipeline một lượt, nhờ vậy có thể dừng sớm.
- *`map` vs `flatMap`?* → `map` turns one element into one element. `flatMap` turns one element into a stream and flattens them all, for example a list of orders into one stream of order lines.
  VI: `map` biến một phần tử thành một phần tử. `flatMap` biến một phần tử thành một stream rồi trải phẳng tất cả, ví dụ từ danh sách đơn hàng ra một stream mọi dòng hàng.
- *What is the cost of `sorted` and `distinct` in the middle of a pipeline?* → They are stateful: they must see every element before passing any on, so they buffer data and break the one-by-one flow.
  VI: Hai thao tác này có state: phải thấy hết phần tử rồi mới chuyển tiếp, nên phải giữ dữ liệu trong bộ nhớ và phá luồng xử lý từng phần tử.
- *Why should lambdas in a stream avoid changing outside state?* → Order and thread aren't guaranteed, especially in a parallel stream, so shared mutable state causes races. Use `collect` or `reduce` instead of adding to an outer list.
  VI: Thứ tự và thread chạy không được đảm bảo, nhất là với parallel stream, nên sửa state dùng chung sẽ gây race. Hãy dùng `collect` hoặc `reduce` thay vì thêm vào một list bên ngoài.
- *When is `parallelStream` a bad idea?* → For small data, I/O or blocking calls, ordered operations, or inside a web server, because it uses the common pool shared with the rest of the application.
  VI: Khi dữ liệu nhỏ, khi có I/O hoặc lời gọi blocking, khi cần giữ thứ tự, hoặc trong web server, vì nó dùng pool chung với cả ứng dụng.
- *What makes `Collectors.toMap` throw?* → A duplicate key throws `IllegalStateException` unless I pass a merge function. A null value throws `NullPointerException`.
  VI: Key trùng sẽ ném `IllegalStateException` nếu không truyền hàm merge. Value null sẽ ném `NullPointerException`.

### ThreadLocal và rò rỉ bộ nhớ

**Q:** What is ThreadLocal, and how can it leak memory?

**Trả lời:** ThreadLocal cho mỗi thread một bản sao riêng của biến, nên không cần khóa. Nó hay dùng cho ngữ cảnh theo request, như user hiện tại hay transaction. Với thread pool, thread vẫn sống sau khi request kết thúc, nên phải gọi `remove()` trong `finally`. Nếu quên, dữ liệu cũ lọt sang request sau và giá trị không được GC thu hồi.

*"ThreadLocal gives each thread its own copy of a variable, so no locking is needed. It's used for per-request context, like the current user or a transaction. With a thread pool, the thread lives on after the request, so I must call remove in a finally block. Otherwise stale data leaks into the next request, and the value can't be garbage collected."*

```java
private static final ThreadLocal<UserContext> CURRENT = new ThreadLocal<>();

void handle(Request r) {
    CURRENT.set(UserContext.from(r));
    try { service.process(); }          // service đọc CURRENT.get()
    finally { CURRENT.remove(); }       // bắt buộc khi dùng thread pool
}
```

| Tình huống | Hệ quả |
| --- | --- |
| Quên `remove()` trong thread pool | Request sau thấy dữ liệu của request trước, và bộ nhớ bị giữ |
| Chuyển việc sang thread khác (`@Async`, executor) | Giá trị không đi theo, phải truyền thủ công |
| Virtual thread | Dùng được, nhưng nhiều thread thì nhiều bản sao |

Cần nhớ: giá trị nằm trong `ThreadLocalMap` của chính `Thread`, nên sống cùng thread. Thread pool làm thread sống rất lâu.

**Câu đào sâu:**

- *Where is the value actually stored?* → In a map inside the `Thread` object, with the `ThreadLocal` as a weak key. The key can be collected, but the value stays until the entry is cleaned up, so a pooled thread can hold it for a long time.
  VI: Trong một map nằm ngay trong object `Thread`, với `ThreadLocal` là weak key. Key có thể bị thu hồi nhưng value vẫn ở lại đến khi entry được dọn, nên thread trong pool có thể giữ nó rất lâu.
- *Why does `@Async` lose the security context or request id?* → The task runs on another thread whose `ThreadLocal` is empty. Wrap the executor with a task decorator that copies the context, or pass the data as a parameter.
  VI: Task chạy trên thread khác, mà `ThreadLocal` của thread đó trống. Bọc executor bằng task decorator để sao chép ngữ cảnh, hoặc truyền dữ liệu qua tham số.
- *Is `InheritableThreadLocal` a fix?* → It copies the value to threads created by the current thread. But a pool creates its threads once, so later tasks don't get updated values.
  VI: Nó chỉ sao chép giá trị sang thread do thread hiện tại tạo ra. Thread pool tạo thread một lần từ đầu, nên các task sau không nhận được giá trị mới.
- *When would I avoid `ThreadLocal`?* → When I can pass the value as a parameter. It hides dependencies, makes tests harder, and is risky with pools and reactive code.
  VI: Khi có thể truyền giá trị qua tham số. ThreadLocal che giấu phụ thuộc, khó test, và rủi ro với thread pool và code reactive.
- *What are scoped values?* → A newer, safer alternative: the value is bound for the duration of a block, is immutable, and is removed automatically, which suits virtual threads.
  VI: Một cách thay thế mới và an toàn hơn: giá trị chỉ gắn trong một khối code, không đổi được và tự được gỡ khi ra khỏi khối, rất hợp với virtual thread.

### Deadlock trong Java và virtual thread

**Q:** What is a deadlock in Java, and how do you prevent it? Do virtual threads change that?

**Trả lời:** Deadlock là khi các thread chờ nhau mãi mãi, ví dụ thread A giữ lock 1 và chờ lock 2, còn thread B giữ lock 2 và chờ lock 1. Em phòng tránh bằng cách luôn lấy lock theo cùng một thứ tự, giữ lock thật ngắn, và dùng `tryLock` có timeout. Virtual thread làm việc blocking rẻ đi, nhưng không loại bỏ được deadlock.

*"A deadlock is when threads wait for each other forever. For example, thread A holds lock 1 and wants lock 2, while thread B holds lock 2 and wants lock 1. I prevent it by always taking locks in the same order, holding them briefly, and using tryLock with a timeout. Virtual threads make blocking cheap, but they don't remove deadlocks."*

```java
// Lỗi: hai thread lấy khoá ngược thứ tự
void transfer(Account a, Account b) {
    synchronized (a) { synchronized (b) { /* ... */ } }   // T1: transfer(x, y), T2: transfer(y, x)
}

// Sửa: luôn khoá theo thứ tự cố định (ví dụ theo id)
void transfer(Account a, Account b) {
    Account first = a.id() < b.id() ? a : b, second = first == a ? b : a;
    synchronized (first) { synchronized (second) { /* ... */ } }
}
```

| Điều kiện gây deadlock (cần cả bốn) | Cách phá |
| --- | --- |
| Mutual exclusion | Dùng cấu trúc không khoá (CAS, immutable) |
| Hold and wait | Lấy hết khoá một lần, hoặc `tryLock` rồi nhả |
| No preemption | `tryLock(timeout)` rồi bỏ cuộc |
| Circular wait | Khoá theo thứ tự cố định |

Cần nhớ: tìm deadlock bằng `jstack` hoặc `jcmd Thread.print`; JVM sẽ in "Found one Java-level deadlock".

**Câu đào sâu:**

- *How do I detect a deadlock in a running application?* → Take a thread dump with `jstack <pid>` or `jcmd <pid> Thread.print`. The JVM lists the deadlocked threads, the locks they hold, and the locks they wait for.
  VI: Lấy thread dump bằng `jstack <pid>` hoặc `jcmd <pid> Thread.print`. JVM liệt kê các thread bị deadlock, lock chúng đang giữ và lock chúng đang chờ.
- *Deadlock vs livelock vs starvation?* → Deadlock: threads are blocked forever. Livelock: threads keep reacting to each other but make no progress. Starvation: one thread never gets the resource because others always win.
  VI: Deadlock: các thread bị chặn mãi mãi. Livelock: các thread liên tục phản ứng với nhau nhưng không tiến được. Starvation: một thread không bao giờ lấy được tài nguyên vì thread khác luôn thắng.
- *What is a virtual thread, and what problem does it solve?* → A lightweight thread the JVM schedules on a few carrier threads. When it blocks on I/O it is unmounted, so I can run one thread per request without a huge pool.
  VI: Là thread nhẹ do JVM lập lịch trên vài carrier thread. Khi chờ I/O, nó được gỡ khỏi carrier, nên có thể chạy mỗi request một thread mà không cần pool khổng lồ.
- *What is thread pinning?* → A virtual thread that blocks inside a `synchronized` block (in older versions) or a native call keeps its carrier thread blocked, which cuts scalability. Use `ReentrantLock` for long blocking sections.
  VI: Virtual thread bị chặn bên trong khối `synchronized` (ở các bản cũ) hoặc lời gọi native sẽ giữ luôn carrier thread, làm giảm khả năng scale. Với đoạn blocking dài, dùng `ReentrantLock`.
- *Can a thread pool deadlock without any lock?* → Yes. If a task waits for another task submitted to the same full pool, no thread is free to run it. That's thread pool starvation deadlock. Use separate pools, or don't wait inside tasks.
  VI: Có. Nếu một task chờ task khác được gửi vào cùng pool đã đầy, sẽ không còn thread nào để chạy task đó. Đây là starvation deadlock của thread pool. Dùng pool riêng, hoặc đừng chờ bên trong task.

### Design pattern hay hỏi

**Q:** Which design patterns do you use most, and why?

**Trả lời:** Em dùng nhiều nhất là Singleton (một instance, thường do Spring container quản lý), Factory (giấu cách tạo object), Builder (tạo object nhiều field cho dễ đọc), Strategy (đổi thuật toán lúc chạy) và Observer (phát sự kiện cho các listener). Em chọn pattern để giải một vấn đề cụ thể, không phải để chứng tỏ mình biết nó.

*"The ones I use most are Singleton, one instance, usually managed by the Spring container; Factory, to hide how an object is created; Builder, to build objects with many fields readably; Strategy, to swap an algorithm at runtime; and Observer, to publish events to listeners. I pick a pattern to solve a concrete problem, not to show that I know it."*

```java
// Strategy: bỏ chuỗi if-else theo loại
interface DiscountPolicy { BigDecimal apply(BigDecimal total); }
class Vip implements DiscountPolicy { public BigDecimal apply(BigDecimal t) { return t.multiply(new BigDecimal("0.9")); } }
class Regular implements DiscountPolicy { public BigDecimal apply(BigDecimal t) { return t; } }

class Checkout {
    private final Map<String, DiscountPolicy> policies;      // Spring inject tất cả bean cùng interface
    BigDecimal total(String type, BigDecimal raw) { return policies.get(type).apply(raw); }
}
```

| Pattern | Giải quyết | Ví dụ trong Java/Spring |
| --- | --- | --- |
| Singleton | Một instance dùng chung | Bean scope mặc định của Spring |
| Factory | Tách việc tạo object khỏi nơi dùng | `BeanFactory`, `List.of`, `Calendar.getInstance` |
| Builder | Object nhiều tham số tuỳ chọn | `StringBuilder`, `HttpRequest.newBuilder()` |
| Strategy | Đổi thuật toán lúc chạy | `Comparator`, nhiều `PaymentGateway` |
| Observer | Thông báo cho nhiều listener | `ApplicationEventPublisher` |
| Proxy / Decorator | Bọc object để thêm hành vi | `@Transactional` proxy, `BufferedReader` |

Cần nhớ: chỉ ra được pattern đó nằm ở đâu trong Spring hay JDK thì thuyết phục hơn thuộc lòng định nghĩa.

**Câu đào sâu:**

- *Why is a hand-written Singleton often replaced by a container bean?* → A static singleton is global state, hard to test and hard to replace. A container-managed singleton is created and injected by Spring, and can be mocked in tests.
  VI: Singleton static là state toàn cục, khó test và khó thay thế. Singleton do container quản lý thì Spring tạo và inject, và mock được khi test.
- *How do you write a thread-safe Singleton in plain Java?* → Use an enum singleton or the holder idiom (a static inner class holding the instance). Both are thread-safe through class initialization. Double-checked locking needs `volatile`.
  VI: Dùng enum singleton hoặc holder idiom (một static inner class giữ instance). Cả hai đều thread-safe nhờ cơ chế khởi tạo class. Còn double-checked locking thì bắt buộc có `volatile`.
- *Strategy vs a long if-else on a type field?* → Strategy puts each rule in its own class. Adding a rule means adding a class, not editing a growing method, which follows the open-closed principle.
  VI: Strategy đặt mỗi quy tắc vào một class riêng. Thêm quy tắc là thêm class, không phải sửa một method ngày càng phình to, đúng nguyên tắc open-closed.
- *Builder vs a constructor with many parameters?* → A builder names every argument, allows optional ones, and can validate in `build()`. Long constructors are easy to call with arguments in the wrong order.
  VI: Builder đặt tên cho từng tham số, cho phép tham số tùy chọn và kiểm tra hợp lệ trong `build()`. Constructor dài rất dễ truyền nhầm thứ tự tham số.
- *Decorator vs Proxy?* → Both wrap an object behind the same interface. A decorator adds behaviour the caller chooses; a proxy controls access (lazy loading, security, transactions) and is usually invisible to the caller.
  VI: Cả hai đều bọc object sau cùng một interface. Decorator thêm hành vi do bên gọi chọn; proxy kiểm soát truy cập (lazy loading, bảo mật, transaction) và bên gọi thường không biết có nó.

### SOLID

**Q:** What is SOLID, and how do you apply it?

**Trả lời:** SOLID là năm nguyên tắc thiết kế: single responsibility, open-closed, Liskov substitution, interface segregation và dependency inversion. Trong thực tế, em dùng chúng để giữ class nhỏ, thêm hành vi bằng cách thêm code chứ không sửa code đang chạy, và phụ thuộc vào interface để dễ test và dễ thay implementation.

*"SOLID is five design principles: single responsibility, open-closed, Liskov substitution, interface segregation and dependency inversion. In practice I use them to keep classes small, to add behaviour by adding code instead of editing working code, and to depend on interfaces so I can test and swap implementations."*

| Chữ | Nguyên tắc | Dấu hiệu vi phạm |
| --- | --- | --- |
| S | Một class một lý do để thay đổi | Class vừa xử lý nghiệp vụ, vừa gửi email, vừa ghi DB |
| O | Mở để mở rộng, đóng để sửa | Mỗi loại mới lại sửa `if-else` cũ |
| L | Lớp con dùng thay lớp cha mà không phá hành vi | Lớp con ném `UnsupportedOperationException` ở method cha hỗ trợ |
| I | Interface nhỏ, đúng nhu cầu | Class phải cài method nó không dùng |
| D | Phụ thuộc vào abstraction | `new` trực tiếp class cụ thể trong service |

Cần nhớ: Spring DI chính là dependency inversion: service nhận interface qua constructor, container quyết định implementation.

**Câu đào sâu:**

- *Give a real example of breaking Liskov substitution.* → `Arrays.asList(...)` returns a `List` whose `add` throws. Code that accepts any `List` and adds to it breaks when given that list. A subclass should keep its parent's promises.
  VI: `Arrays.asList(...)` trả về một `List` mà `add` ném lỗi. Code nhận `List` bất kỳ rồi thêm phần tử sẽ hỏng khi nhận list này. Lớp con phải giữ đúng cam kết của lớp cha.
- *Dependency inversion vs dependency injection?* → Inversion is the design rule that high-level code depends on abstractions. Injection is a technique for supplying the implementation from outside. DI helps follow DIP, but they aren't the same thing.
  VI: Inversion là nguyên tắc thiết kế: code cấp cao phụ thuộc vào abstraction. Injection là kỹ thuật đưa implementation từ bên ngoài vào. DI giúp làm đúng DIP, nhưng hai thứ không giống nhau.
- *How is the single responsibility principle misapplied?* → By splitting code into so many tiny classes that the flow is hard to follow. A responsibility means one reason to change, not one method per class.
  VI: Chia nhỏ đến mức quá nhiều class tí hon, khó theo dõi luồng chạy. Một trách nhiệm nghĩa là một lý do để thay đổi, không phải mỗi class một method.
- *How do I add a new payment method without editing existing code?* → Define a `PaymentMethod` interface and add a new implementation bean. Checkout picks it by key from the injected map, so existing code stays untouched.
  VI: Định nghĩa interface `PaymentMethod` và thêm một bean implementation mới. Checkout chọn nó theo key từ map được inject, nên code cũ không phải sửa.

### Serialization

**Q:** What is serialization, and why is Java serialization risky?

**Trả lời:** Serialization biến object thành byte hoặc text để lưu hoặc gửi đi, còn deserialization dựng lại object. Serialization có sẵn của Java rủi ro và ít dùng: nó lộ cấu trúc class và từng có nhiều lỗ hổng chạy code từ xa. Với API và message, em dùng JSON hoặc format có schema như Protobuf, Avro, và không bao giờ deserialize dữ liệu không tin cậy bằng `ObjectInputStream`.

*"Serialization turns an object into bytes or text so it can be stored or sent; deserialization rebuilds it. Java's built-in serialization is risky and rarely used: it exposes the class structure and has a history of remote code execution bugs. For APIs and messages I use JSON, or a schema format like Protobuf or Avro, and I never deserialize untrusted data with ObjectInputStream."*

```java
class Session implements Serializable {
    private static final long serialVersionUID = 1L;   // đổi khi cấu trúc class thay đổi không tương thích
    private String userId;
    private transient String password;                  // transient: không được ghi ra
}
```

| Cách | Ưu | Nhược |
| --- | --- | --- |
| Java serialization | Có sẵn | Nhị phân khó đọc, kém an toàn, gắn chặt với class |
| JSON (Jackson) | Dễ đọc, phổ biến | Lớn hơn, không có schema chặt |
| Protobuf / Avro | Nhỏ, nhanh, có schema và tiến hoá phiên bản | Cần định nghĩa schema |

Cần nhớ: với message giữa các service, quan trọng nhất là **tương thích phiên bản**. Thêm field tùy chọn thì an toàn; đổi kiểu hoặc xóa field thì làm hỏng consumer cũ.

**Câu đào sâu:**

- *What is `serialVersionUID` for?* → It identifies the class version. If the stored value differs from the current class, deserialization throws `InvalidClassException`. Declaring it explicitly avoids breaking on harmless changes.
  VI: Nó đánh dấu phiên bản của class. Nếu giá trị lúc lưu khác class hiện tại, deserialization ném `InvalidClassException`. Khai báo rõ ràng giúp không bị lỗi khi chỉ thay đổi vô hại.
- *What does `transient` do?* → It excludes a field from the serialized form, for example a password or a cache. After deserialization the field has its default value.
  VI: Nó loại field khỏi dữ liệu được ghi ra, ví dụ mật khẩu hay cache. Sau khi deserialize, field đó mang giá trị mặc định.
- *Why is Java deserialization a security risk?* → Rebuilding an object can run code in `readObject` and in classes on the classpath (gadget chains), so reading an attacker's data can execute code. Filter with `ObjectInputFilter`, or avoid it.
  VI: Dựng lại object có thể chạy code trong `readObject` và trong các class trên classpath (gadget chain), nên đọc dữ liệu của kẻ tấn công có thể dẫn tới chạy code. Lọc bằng `ObjectInputFilter`, hoặc tránh dùng hẳn.
- *How does Jackson handle an unknown field in JSON?* → By default it fails on unknown properties. In a service that must tolerate newer producers, I disable `FAIL_ON_UNKNOWN_PROPERTIES` or use `@JsonIgnoreProperties(ignoreUnknown = true)`.
  VI: Mặc định Jackson báo lỗi khi gặp field lạ. Với service phải chịu được producer mới hơn, em tắt `FAIL_ON_UNKNOWN_PROPERTIES` hoặc dùng `@JsonIgnoreProperties(ignoreUnknown = true)`.
- *How do I evolve a message schema safely?* → Add only optional fields with defaults, never reuse a field number or name for a new meaning, and deploy consumers before producers.
  VI: Chỉ thêm field tùy chọn có giá trị mặc định, không bao giờ dùng lại số hay tên field cho nghĩa mới, và deploy consumer trước producer.
