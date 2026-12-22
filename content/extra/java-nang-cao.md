## Java nâng cao: Reflection và cơ chế bên dưới

Nhóm này kiểm tra bạn có hiểu framework (Spring, Hibernate, Jackson) chạy thế nào bên dưới không. Mỗi câu: câu hỏi tiếng Anh, đáp án mẫu tiếng Việt và tiếng Anh, điểm cần nhớ và câu đào sâu.

### Reflection là gì và dùng khi nào?

**Q:** What is reflection, and when would you use it?

**Trả lời:** Reflection cho phép chương trình xem và dùng class, method, field lúc chạy mà không cần biết trước lúc biên dịch. Spring, Hibernate và Jackson dùng nó để tạo object, inject phụ thuộc và ánh xạ field. Nó linh hoạt nhưng chậm hơn gọi trực tiếp, bỏ qua kiểm tra lúc biên dịch và có thể phá tính đóng gói. Vì vậy em tránh dùng trong code ứng dụng và để framework lo.

*"Reflection lets a program inspect and use classes, methods and fields at runtime, without knowing them at compile time. Spring, Hibernate and Jackson use it to create objects, inject dependencies and map fields. It's flexible, but it's slower than a direct call, skips compile-time checks, and can break encapsulation. So I avoid it in application code and leave it to frameworks."*

Điểm vào của reflection là đối tượng `Class<?>`. Từ đó lấy được constructor, method, field và annotation.

```java
Class<?> type = Class.forName("com.example.OrderService");   // hoặc obj.getClass(), Order.class
Object bean = type.getDeclaredConstructor().newInstance();    // tạo object

Method m = type.getDeclaredMethod("place", Order.class);
m.setAccessible(true);                                        // vượt qua private (bị giới hạn từ Java 9)
Object result = m.invoke(bean, order);                        // gọi method

Field f = type.getDeclaredField("status");
f.setAccessible(true);
f.set(bean, "PAID");                                          // đọc/ghi field
```

| Cách | Khi nào dùng | Chi phí |
| --- | --- | --- |
| Gọi trực tiếp | Biết kiểu lúc biên dịch | Thấp nhất, JIT inline được |
| Reflection (`Method.invoke`) | Framework, plugin, serialization | Cao hơn: kiểm tra quyền, boxing, khó inline |
| `MethodHandle` | Gọi động hiệu năng tốt hơn | Gần trực tiếp nếu giữ handle là hằng |
| Sinh code (annotation processor) | Muốn nhanh và an toàn kiểu | Không tốn gì lúc chạy |

Cần nhớ: reflection là cách framework "nhìn thấy" code của bạn lúc chạy. Hãy cache `Method`/`Field` đã tra, đừng tra lại mỗi lần gọi.

**Câu đào sâu:**

- *Why is reflection slower than a direct call?* → It checks access and argument types on every call, boxes primitives, and the JIT often can't inline it. Looking up the `Method` is also costly, so frameworks cache it.
  VI: Mỗi lần gọi nó đều kiểm tra quyền và kiểu tham số, phải boxing kiểu nguyên thủy, và JIT thường không inline được. Việc tra `Method` cũng tốn, nên framework luôn cache lại.
- *What does `setAccessible(true)` do, and what limits it?* → It turns off Java's access checks so private members can be used. Since Java 9, modules (and strong encapsulation from Java 17) block it for JDK internals unless the package is opened with `--add-opens`.
  VI: Nó tắt kiểm tra quyền truy cập để dùng được thành phần private. Từ Java 9, module (và đóng gói chặt từ Java 17) chặn việc này với phần bên trong JDK, trừ khi mở package bằng `--add-opens`.
- *`getDeclaredMethods` vs `getMethods`?* → `getDeclaredMethods` returns every method declared in that class, private ones included, but not inherited ones. `getMethods` returns only public methods, inherited ones included.
  VI: `getDeclaredMethods` trả về mọi method khai báo trong chính class đó, kể cả private, nhưng không có method kế thừa. `getMethods` chỉ trả method public, kể cả method kế thừa.
- *What does `Method.invoke` throw, and which exception hides the real error?* → `InvocationTargetException` wraps whatever the called method threw, so call `getCause()` to see the real one. `IllegalAccessException` means the access check failed.
  VI: `InvocationTargetException` bọc lỗi mà method được gọi ném ra, nên phải gọi `getCause()` để thấy lỗi thật. `IllegalAccessException` nghĩa là kiểm tra quyền truy cập thất bại.
- *Can reflection change a `final` or `static final` field?* → A `final` instance field can be changed after `setAccessible(true)`, but the JIT may have inlined the old value, so results are unpredictable. A `static final` constant is inlined by the compiler and effectively can't be changed. Records and hidden classes reject the change.
  VI: Field `final` của instance đổi được sau `setAccessible(true)`, nhưng JIT có thể đã inline giá trị cũ nên kết quả khó lường. Hằng `static final` bị compiler inline nên coi như không đổi được. Record và hidden class từ chối thay đổi.
- *How does reflection hurt GraalVM native image?* → Native image analyses a closed world at build time, so classes used only through reflection are removed unless listed in reflection config. That's why Spring has an ahead-of-time mode that generates this metadata.
  VI: Native image phân tích "thế giới đóng" lúc build, nên class chỉ được dùng qua reflection sẽ bị loại bỏ nếu không khai báo trong cấu hình reflection. Đó là lý do Spring có chế độ AOT để sinh sẵn metadata này.

### Annotation hoạt động thế nào?

**Q:** How do annotations work?

**Trả lời:** Annotation là metadata gắn vào code. Tự nó không làm gì cả: phải có thứ gì đó đọc nó. Retention quyết định lúc nào nó còn thấy được: `SOURCE` chỉ cho compiler, `CLASS` nằm trong bytecode, `RUNTIME` đọc được bằng reflection. Framework đọc annotation `RUNTIME` như `@Transactional`, `@Entity`; còn Lombok, MapStruct xử lý annotation lúc biên dịch.

*"An annotation is metadata attached to code. It does nothing by itself; something has to read it. The retention policy decides when it's visible: SOURCE for the compiler only, CLASS in the bytecode, and RUNTIME through reflection. Frameworks read RUNTIME annotations like @Transactional or @Entity, while tools like Lombok and MapStruct process them at compile time."*

```java
@Retention(RetentionPolicy.RUNTIME)
@Target(ElementType.METHOD)
public @interface Audited { String action(); }

Method m = service.getClass().getMethod("place", Order.class);
if (m.isAnnotationPresent(Audited.class)) {
    String action = m.getAnnotation(Audited.class).action();   // đọc bằng reflection
}
```

| Retention | Ai đọc được | Ví dụ |
| --- | --- | --- |
| `SOURCE` | Compiler, annotation processor | `@Override`, Lombok |
| `CLASS` (mặc định) | Công cụ đọc bytecode | Một số công cụ phân tích |
| `RUNTIME` | Reflection lúc chạy | `@Transactional`, `@Entity`, `@Autowired` |

Cần nhớ: annotation chỉ là dữ liệu. `@Transactional` có tác dụng nhờ một proxy đọc annotation đó, không phải nhờ bản thân annotation.

**Câu đào sâu:**

- *Why does `@Transactional` do nothing on a method called from the same class?* → The annotation is read by a proxy around the bean. A call inside the same object skips the proxy, so no transaction starts.
  VI: Annotation được proxy bao quanh bean đọc. Lời gọi bên trong cùng object không đi qua proxy, nên không có transaction nào được mở.
- *Compile-time vs runtime annotation processing: which one, and why?* → Compile-time processing (Lombok, MapStruct, Dagger) generates code with no runtime cost and fails early. Runtime processing (Spring, Jackson) is more flexible but costs startup time and needs reflection.
  VI: Xử lý lúc biên dịch (Lombok, MapStruct, Dagger) sinh code, không tốn gì lúc chạy và báo lỗi sớm. Xử lý lúc chạy (Spring, Jackson) linh hoạt hơn nhưng tốn thời gian khởi động và cần reflection.
- *What does `@Inherited` do?* → It lets a class inherit an annotation from its superclass. It only works for class annotations, not methods or interfaces.
  VI: Nó cho class con kế thừa annotation từ class cha. Chỉ áp dụng cho annotation trên class, không áp dụng cho method hay interface.
- *What is a meta-annotation, and where is it used?* → An annotation placed on another annotation. For example, `@SpringBootApplication` combines `@Configuration`, `@EnableAutoConfiguration` and `@ComponentScan`.
  VI: Là annotation đặt trên một annotation khác. Ví dụ `@SpringBootApplication` gộp `@Configuration`, `@EnableAutoConfiguration` và `@ComponentScan`.
- *Can an annotation attribute be any type?* → No. Only primitives, `String`, `Class`, enums, other annotations, and arrays of these, and the values must be compile-time constants.
  VI: Không. Chỉ được dùng kiểu nguyên thủy, `String`, `Class`, enum, annotation khác và mảng của chúng, và giá trị phải là hằng lúc biên dịch.

### Generics và type erasure

**Q:** How do generics work in Java, and what is type erasure?

**Trả lời:** Generics cho an toàn kiểu lúc biên dịch. Lúc chạy, tham số kiểu bị xóa: `List<String>` và `List<Integer>` là cùng một class. Compiler tự chèn lệnh ép kiểu, nên không viết được `new T()` hay `instanceof List<String>`. Với wildcard, em theo quy tắc PECS: producer dùng `extends`, consumer dùng `super`.

*"Generics give type safety at compile time. At runtime the type arguments are erased, so a List of String and a List of Integer are the same class. The compiler inserts the casts, which is why I can't write `new T()` or `instanceof List<String>`. For wildcards I follow PECS: producer extends, consumer super."*

```java
List<String> a = new ArrayList<>();
List<Integer> b = new ArrayList<>();
a.getClass() == b.getClass();        // true: cả hai chỉ là ArrayList

List<Object> objs = new ArrayList<String>();   // lỗi biên dịch: generics bất biến (invariant)
List<? extends Number> src = ints;             // đọc được, không thêm được (producer)
List<? super Integer>  dst = nums;             // thêm Integer được, đọc ra chỉ là Object (consumer)
```

| Wildcard | Đọc | Ghi | Dùng khi |
| --- | --- | --- | --- |
| `List<? extends T>` | Ra `T` | Không (trừ `null`) | Lấy dữ liệu ra (producer) |
| `List<? super T>` | Ra `Object` | Thêm `T` | Đưa dữ liệu vào (consumer) |
| `List<?>` | Ra `Object` | Không | Không quan tâm kiểu |

Cần nhớ: PECS = Producer Extends, Consumer Super. Mảng thì covariant, còn generics thì invariant.

**Câu đào sâu:**

- *Why can't I write `new T()` or `new T[10]`?* → Because of erasure, T doesn't exist at runtime, so the JVM doesn't know which class to create. Pass a `Class<T>` or a `Supplier<T>` instead.
  VI: Do bị xóa kiểu, T không tồn tại lúc chạy nên JVM không biết tạo class nào. Hãy truyền `Class<T>` hoặc `Supplier<T>` vào.
- *Why doesn't `List<Object> = new ArrayList<String>()` compile, when `Object[] = new String[1]` does?* → Arrays are covariant and checked at runtime (`ArrayStoreException`). Generics are invariant and checked at compile time, because with erasure there'd be no runtime check.
  VI: Mảng là covariant và được kiểm tra lúc chạy (`ArrayStoreException`). Generics là invariant và kiểm tra lúc biên dịch, vì sau khi xóa kiểu thì lúc chạy không còn gì để kiểm tra.
- *How can I read a generic type at runtime despite erasure?* → The generic signatures of fields, methods and superclasses are kept in the class file. A super type token (`new TypeReference<List<Order>>() {}`) reads them through `getGenericSuperclass()`. That's how Jackson handles generic types.
  VI: Chữ ký generic của field, method và class cha vẫn được lưu trong file class. Super type token (`new TypeReference<List<Order>>() {}`) đọc chúng qua `getGenericSuperclass()`. Jackson xử lý kiểu generic theo cách này.
- *What is heap pollution?* → A variable of a parameterized type points to an object of another type, usually through raw types or unchecked casts. The error appears later as a `ClassCastException`, far from the cause.
  VI: Một biến kiểu generic trỏ tới object khác kiểu, thường do dùng raw type hoặc ép kiểu không kiểm tra. Lỗi lộ ra muộn dưới dạng `ClassCastException`, ở chỗ rất xa nguyên nhân.
- *What is a bridge method?* → A synthetic method the compiler adds so an overriding method with a specific type still matches the erased signature of the generic parent. It's why reflection sometimes shows duplicate methods.
  VI: Là method tổng hợp do compiler thêm vào, để method override có kiểu cụ thể vẫn khớp chữ ký đã bị xóa kiểu của lớp cha generic. Đó là lý do reflection đôi khi hiện method trùng tên.

### ClassLoader và quá trình nạp lớp

**Q:** How does class loading work in Java?

**Trả lời:** Class được ClassLoader nạp một cách lười, tức là lúc cần mới nạp. Quá trình gồm ba giai đoạn: loading, linking (verify, prepare, resolve) và initialization. ClassLoader dùng cơ chế ủy quyền cho cha: hỏi loader cha trước, nên không ai thay được class lõi như `java.lang.String`. Cùng một class do hai loader nạp là hai kiểu khác nhau; điều này gây `ClassCastException`, và cũng là cơ sở cho hot reload và cô lập ứng dụng trong container.

*"Classes are loaded lazily by a ClassLoader, in three stages: loading, linking, which is verify, prepare and resolve, and initialization. ClassLoaders use parent delegation: a loader asks its parent first, so core classes like java.lang.String can't be replaced. The same class loaded by two loaders is two different types. That causes ClassCastException, and it's also how hot reload and container isolation work."*

```
Bootstrap  (java.base: String, List ...)
   ↑ parent
Platform   (các module JDK khác)
   ↑ parent
Application (classpath của app, JAR của bạn và thư viện)
   ↑ parent
Custom      (web container, plugin, hot reload)
```

| Giai đoạn | Việc làm |
| --- | --- |
| Loading | Đọc `.class`, tạo đối tượng `Class` |
| Verification | Kiểm tra bytecode hợp lệ |
| Preparation | Cấp bộ nhớ cho static, gán giá trị mặc định |
| Resolution | Đổi tham chiếu symbolic thành trực tiếp |
| Initialization | Chạy khối `static` và gán static thật sự |

Cần nhớ: một class được định danh bằng cặp (tên class, ClassLoader). Vì nạp lười, lỗi thiếu class chỉ lộ ra khi chạy tới đúng dòng đó.

**Câu đào sâu:**

- *What is parent delegation, and what does it protect?* → A loader asks its parent first and only loads the class itself if the parent can't. This stops application code from replacing core classes like `java.lang.Object`.
  VI: Loader hỏi loader cha trước, chỉ tự nạp khi cha không nạp được. Nhờ vậy code ứng dụng không thể thay class lõi như `java.lang.Object`.
- *`ClassNotFoundException` vs `NoClassDefFoundError`?* → The first is an exception from an explicit load, like `Class.forName`, that finds no class. The second is an error: the class existed at compile time but is missing, or failed to initialize, at runtime.
  VI: Cái đầu là exception khi nạp tường minh, ví dụ `Class.forName`, mà không tìm thấy class. Cái sau là error: lúc biên dịch có class, nhưng lúc chạy thì thiếu hoặc khởi tạo thất bại.
- *When exactly is a class initialized?* → On the first `new`, the first access to a static member that isn't a compile-time constant, the first static method call, or when a subclass is initialized. Just declaring a variable doesn't trigger it.
  VI: Khi `new` lần đầu, khi truy cập lần đầu một static không phải hằng biên dịch, khi gọi static method lần đầu, hoặc khi class con được khởi tạo. Chỉ khai báo biến thì chưa kích hoạt.
- *Why does a web container use a separate ClassLoader per application?* → So two applications can use different versions of the same library without conflict, and one application can be unloaded and redeployed. The cost is that classes aren't shared, so memory use goes up.
  VI: Để hai ứng dụng dùng hai phiên bản khác nhau của cùng thư viện mà không xung đột, và để gỡ, deploy lại từng ứng dụng. Đổi lại class không được dùng chung nên tốn bộ nhớ hơn.
- *What causes a memory leak around ClassLoaders?* → A class and its loader are collected only when nothing references them. A static field, a thread or a `ThreadLocal` from the old application that outlives a redeploy keeps the whole loader, and all its classes, in Metaspace.
  VI: Class và loader của nó chỉ được thu hồi khi không còn gì tham chiếu. Một static field, một thread hay một `ThreadLocal` của ứng dụng cũ còn sống sau khi redeploy sẽ giữ cả loader và mọi class của nó trong Metaspace.

### Java Memory Model và happens-before

**Q:** What is the Java Memory Model, and what does happens-before mean?

**Trả lời:** Java Memory Model quy định khi nào một thread chắc chắn thấy được giá trị do thread khác ghi. Không có đồng bộ, compiler và CPU có thể đảo thứ tự lệnh và giữ giá trị trong cache, nên thread có thể đọc dữ liệu cũ. Quan hệ happens-before, tạo bởi `synchronized`, `volatile`, `Thread.start`/`join` và field `final`, đảm bảo cả khả năng thấy được lẫn thứ tự.

*"The Java Memory Model defines when one thread is guaranteed to see another thread's writes. Without synchronization, the compiler and the CPU can reorder instructions and keep values in caches, so a thread can read stale data. A happens-before relationship, created by synchronized, volatile, Thread.start and join, and final fields, guarantees both visibility and ordering."*

```java
class Flag {
    boolean ready;          // không volatile
    int value;

    void writer() { value = 42; ready = true; }
    void reader() { if (ready) System.out.println(value); }  // có thể thấy ready = true nhưng value = 0
}
// Sửa: khai báo `volatile boolean ready`. Ghi value xảy ra-trước ghi ready, và đọc ready thấy cả value.
```

| Quy tắc happens-before | Ý nghĩa |
| --- | --- |
| Monitor lock | Mở khoá `synchronized` xảy ra-trước lần khoá kế tiếp trên cùng monitor |
| `volatile` | Ghi một biến volatile xảy ra-trước mọi lần đọc sau nó |
| Thread start/join | Mọi việc trước `start()` hiện ra trong thread mới; mọi việc trong thread hiện ra sau `join()` |
| `final` field | Giá trị đã gán xong trong constructor được thấy bởi mọi thread (nếu `this` không bị lộ) |

Cần nhớ: có hai chuyện khác nhau. **Visibility** là thread khác thấy giá trị mới; **atomicity** là thao tác không bị chen ngang. `volatile` chỉ cho visibility, nên `count++` vẫn không an toàn.

**Câu đào sâu:**

- *Why is `volatile int count; count++` not thread-safe?* → `count++` is three steps: read, add, write. `volatile` makes each read and write visible, but another thread can slip in between. Use `AtomicInteger` or a lock.
  VI: `count++` gồm ba bước: đọc, cộng, ghi. `volatile` làm từng lần đọc và ghi được thấy, nhưng thread khác vẫn chen vào giữa được. Hãy dùng `AtomicInteger` hoặc lock.
- *What does `volatile` guarantee besides visibility?* → It forbids reordering around the access: writes before a volatile write are visible to any thread that then reads the volatile. That's why it's enough to publish a fully built object through a volatile reference.
  VI: Nó cấm đảo thứ tự quanh lần truy cập: mọi lần ghi trước một lần ghi volatile đều được thấy bởi thread đọc biến volatile đó sau này. Vì vậy công bố một object đã dựng xong qua tham chiếu volatile là đủ an toàn.
- *Why does double-checked locking need `volatile`?* → Without it, another thread can see the singleton reference before the constructor finishes, because the assignment can be reordered before field initialization. `volatile` prevents that.
  VI: Nếu thiếu, thread khác có thể thấy tham chiếu singleton trước khi constructor chạy xong, vì phép gán có thể bị đảo lên trước việc khởi tạo field. `volatile` ngăn điều đó.
- *What is safe publication?* → Making an object visible to other threads together with all its fields. Ways to do it: a `final` field, a `volatile` or `AtomicReference`, a lock, or a thread-safe collection.
  VI: Là cho thread khác thấy object cùng với đầy đủ các field của nó. Cách làm: field `final`, biến `volatile` hoặc `AtomicReference`, lock, hoặc collection thread-safe.
- *What is a data race, and is it always a bug?* → Two threads access the same variable, at least one writes, and there's no happens-before between them. The JMM then allows surprising results, so treat it as a bug even if tests pass.
  VI: Hai thread cùng truy cập một biến, ít nhất một thread ghi, và giữa chúng không có happens-before. Khi đó JMM cho phép kết quả bất ngờ, nên luôn coi là bug dù test vẫn qua.
- *How does `ThreadLocal` relate to the memory model?* → It avoids sharing: each thread has its own copy, so no visibility rule is needed. The risk is stale values with thread pools, so call `remove()` in a `finally` block.
  VI: Nó tránh việc dùng chung: mỗi thread có bản sao riêng nên không cần quy tắc visibility. Rủi ro là giá trị cũ còn sót lại khi dùng thread pool, nên phải gọi `remove()` trong `finally`.
