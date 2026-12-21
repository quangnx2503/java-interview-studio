<!-- after: Java core -->
## Java nền tảng bổ sung

Các câu Java cơ bản nhưng hay bị hỏi sâu: contract của `equals`, stream, ThreadLocal, deadlock, pattern và SOLID. Mỗi câu có đáp án mẫu tiếng Anh, điểm cần nhớ và câu đào sâu.

### equals và hashCode contract

*"If two objects are equal by equals, they must return the same hashCode. The reverse is not required: different objects can share a hash code. If I override equals I must override hashCode, otherwise hash-based collections such as HashMap and HashSet cannot find the object, because they pick the bucket from the hash code first and call equals only inside that bucket."*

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

Cần nhớ: field dùng trong `equals` phải có mặt trong `hashCode`. Không đưa field có thể thay đổi vào hai hàm này nếu object làm key.

**Câu đào sâu:**

- *What happens if I override `equals` but not `hashCode`?* → Two equal objects can have different hash codes, so they land in different buckets. `set.contains(new Money(...))` returns false and a `HashMap` stores duplicates.
- *Is `hashCode` required to be unique?* → No. Equal objects need equal hashes, but unequal objects may collide. Collisions only cost speed.
- *Why is `instanceof` vs `getClass()` in `equals` a design choice?* → `instanceof` keeps symmetry with subclasses that do not add state, but breaks symmetry if a subclass adds fields. `getClass()` is stricter and safe but treats a subclass as never equal to its parent.
- *How do records and Lombok `@EqualsAndHashCode` help and what is the risk?* → Both generate the pair from the fields, so they stay consistent. The risk with JPA entities is including lazy collections or a database-generated id that is null before saving.
- *What breaks if a mutable key is changed after being put into a HashSet?* → The stored bucket no longer matches its new hash, so `contains` and `remove` fail and the element is leaked.

### Stream API

*"A stream is a pipeline over a data source: zero or more lazy intermediate operations such as filter and map, then one terminal operation such as collect or forEach that starts the work. Streams do not store data and can be consumed only once. A parallel stream splits work over the common ForkJoinPool, which helps only for large CPU-bound data without shared state."*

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

Cần nhớ: không có terminal thì không có gì chạy. Mỗi phần tử đi qua cả pipeline rồi mới đến phần tử kế (không chạy hết `filter` rồi mới `map`).

**Câu đào sâu:**

- *What does it mean that streams are lazy?* → Intermediate operations only describe the work. Nothing runs until a terminal operation, and each element flows through the whole pipeline one by one, which also allows short-circuiting.
- *`map` vs `flatMap`?* → `map` turns one element into one element. `flatMap` turns one element into a stream and flattens all of them, for example a list of orders into one stream of all order lines.
- *`sorted` and `distinct` in the middle of a pipeline: what is the cost?* → They are stateful and must see all elements before passing on, so they buffer data and break the one-by-one flow.
- *Why should lambdas in a stream avoid changing outside state?* → The order and the thread are not guaranteed, especially in a parallel stream, so shared mutable state causes races. Use `collect` or `reduce` instead of adding to an outer list.
- *When is `parallelStream` a bad idea?* → For small data, I/O or blocking calls, ordered operations, or inside a web server, because it uses the common pool shared with the rest of the application.
- *`Collectors.toMap` throws on what?* → `IllegalStateException` on duplicate keys unless I pass a merge function. It also throws `NullPointerException` for a null value.

### ThreadLocal và rò rỉ bộ nhớ

*"ThreadLocal gives each thread its own copy of a variable, so no locking is needed. It is used for per-request context such as the current user or a transaction. With thread pools the thread lives on after the request, so I must call remove in a finally block, otherwise stale data leaks into the next request and the value cannot be garbage collected."*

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
| Quên `remove()` trong thread pool | Request sau thấy dữ liệu của request trước, và giữ bộ nhớ |
| Chuyển việc sang thread khác (`@Async`, executor) | Giá trị không đi theo, phải truyền thủ công |
| Virtual thread | Dùng được, nhưng nhiều thread thì nhiều bản sao |

Cần nhớ: giá trị nằm trong `ThreadLocalMap` của chính `Thread`, nên sống cùng thread. Thread pool làm thread sống rất lâu.

**Câu đào sâu:**

- *Where is the value actually stored?* → In a map inside the `Thread` object, with the `ThreadLocal` as a weak key. The key can be collected but the value stays until the entry is cleaned up, so a pooled thread can hold it for a long time.
- *Why does `@Async` lose the security context or request id?* → The task runs on another thread whose `ThreadLocal` is empty. Wrap the executor with a task decorator that copies the context, or pass the data as a parameter.
- *`InheritableThreadLocal`: is it a fix?* → It copies the value to threads created by the current thread, but a thread pool creates its threads once, so later tasks do not get updated values.
- *When would I avoid `ThreadLocal`?* → When I can pass the value as a parameter. It hides dependencies, makes tests harder and is risky with pools and reactive code.
- *What are scoped values?* → A newer, safer alternative: a value is bound for the duration of a block and is immutable and automatically removed, which suits virtual threads.

### Deadlock trong Java và virtual thread

*"A deadlock happens when threads wait for each other forever, for example thread A holds lock 1 and wants lock 2 while thread B holds lock 2 and wants lock 1. I prevent it by always acquiring locks in the same order, holding locks for a short time, and using tryLock with a timeout. Virtual threads make blocking cheap, but they do not remove deadlocks."*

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

Cần nhớ: cách tìm là `jstack` hoặc `jcmd Thread.print`, JVM in "Found one Java-level deadlock".

**Câu đào sâu:**

- *How do I detect a deadlock in a running application?* → Take a thread dump with `jstack <pid>` or `jcmd <pid> Thread.print`. The JVM lists deadlocked threads, the locks they hold and the locks they wait for.
- *Deadlock vs livelock vs starvation?* → Deadlock: threads are blocked forever. Livelock: threads keep reacting to each other and make no progress. Starvation: a thread never gets the resource because others always win.
- *What is a virtual thread and what problem does it solve?* → A lightweight thread scheduled by the JVM on a few carrier threads. When it blocks on I/O it is unmounted, so I can run one thread per request without a huge pool.
- *What is thread pinning?* → A virtual thread blocked inside a `synchronized` block (in older versions) or a native call keeps its carrier thread blocked, which cuts scalability. Use `ReentrantLock` for long blocking sections.
- *Can a thread pool deadlock without any lock?* → Yes. If a task waits for another task submitted to the same full pool, no thread is free to run it (thread pool starvation deadlock). Use separate pools or avoid waiting inside tasks.

### Design pattern hay hỏi

*"The ones I use most are Singleton (one instance, often handled by the Spring container), Factory (hide how an object is created), Builder (readable construction of objects with many fields), Strategy (swap an algorithm at runtime) and Observer (publish events to listeners). I choose a pattern to solve a concrete problem, not to show that I know it."*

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

Cần nhớ: nói được pattern đó nằm ở đâu trong Spring/JDK thì thuyết phục hơn thuộc định nghĩa.

**Câu đào sâu:**

- *Why is a hand-written Singleton often replaced by a container bean?* → A static singleton is hard to test and replace, and it is global state. A container-managed singleton is created and injected by Spring and can be mocked in tests.
- *How do you write a thread-safe Singleton in plain Java?* → Use an enum singleton or the holder idiom (a static inner class that holds the instance), both thread-safe through class initialization. Double-checked locking needs `volatile`.
- *Strategy vs a long if-else on a type field?* → Strategy puts each rule into its own class, so adding a rule means adding a class rather than editing a growing method, which follows the open-closed principle.
- *Builder vs a constructor with many parameters?* → A builder names every argument, allows optional ones and can validate in `build()`. Telescoping constructors are easy to call with the arguments in the wrong order.
- *Decorator vs Proxy?* → Both wrap an object with the same interface. A decorator adds behavior chosen by the caller; a proxy controls access (lazy loading, security, transactions) and is usually invisible to the caller.

### SOLID

*"SOLID is five design guidelines: single responsibility, open-closed, Liskov substitution, interface segregation and dependency inversion. In practice I use them to keep classes small, to add behavior by adding code instead of editing working code, and to depend on interfaces so I can test and replace implementations."*

| Chữ | Nguyên tắc | Dấu hiệu vi phạm |
| --- | --- | --- |
| S | Một class một lý do để thay đổi | Class vừa xử lý nghiệp vụ, vừa gửi email, vừa ghi DB |
| O | Mở để mở rộng, đóng để sửa | Mỗi loại mới lại sửa `if-else` cũ |
| L | Lớp con dùng thay lớp cha mà không phá hành vi | Lớp con ném `UnsupportedOperationException` ở method cha hỗ trợ |
| I | Interface nhỏ, đúng nhu cầu | Class phải cài method nó không dùng |
| D | Phụ thuộc vào abstraction | `new` trực tiếp class cụ thể trong service |

Cần nhớ: Spring DI chính là Dependency Inversion: service nhận interface qua constructor, container quyết định implementation.

**Câu đào sâu:**

- *Give a real example of breaking Liskov substitution.* → `Arrays.asList(...)` returns a `List` whose `add` throws. Code that accepts any `List` and adds to it breaks when given that list. A subclass should keep the promises of its parent.
- *Dependency inversion vs dependency injection?* → Inversion is the design rule that high-level code depends on abstractions. Injection is a technique to supply the implementation from outside. DI helps follow DIP but they are not the same thing.
- *How is the single responsibility principle misapplied?* → By splitting into so many tiny classes that the flow is hard to follow. A responsibility means one reason to change, not one method per class.
- *How do I add a new payment method without editing existing code?* → Define a `PaymentMethod` interface and add a new implementation bean. The checkout picks it by key from the injected map, so existing code is untouched.

### Serialization

*"Serialization turns an object into bytes or text so it can be stored or sent, and deserialization rebuilds it. Java's built-in serialization is risky and rarely used: it exposes the class structure and has a history of remote code execution vulnerabilities. For APIs and messages I use JSON or a schema format such as Protobuf or Avro, and I never deserialize untrusted data with ObjectInputStream."*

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

Cần nhớ: với message giữa các service, quan trọng là **tương thích phiên bản**: thêm field tuỳ chọn thì an toàn, đổi kiểu hoặc xoá field thì phá consumer cũ.

**Câu đào sâu:**

- *What is `serialVersionUID` for?* → It identifies the class version. If the stored value and the current class differ, deserialization throws `InvalidClassException`. Declaring it explicitly avoids breaking on harmless changes.
- *What does `transient` do?* → It excludes a field from the serialized form, for example a password or a cache. After deserialization it has the default value.
- *Why is Java deserialization a security risk?* → Rebuilding an object can run code in `readObject` and in classes on the classpath (gadget chains), so reading data from an attacker can execute code. Filter with `ObjectInputFilter` or avoid it.
- *How does Jackson handle an unknown field in JSON?* → By default it fails on unknown properties. In a service that must tolerate newer producers I disable `FAIL_ON_UNKNOWN_PROPERTIES` or use `@JsonIgnoreProperties(ignoreUnknown = true)`.
- *How do I evolve a message schema safely?* → Add only optional fields with defaults, never reuse a field number or name for another meaning, and deploy consumers before producers.
