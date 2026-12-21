## Java nâng cao: Reflection và cơ chế bên dưới

Nhóm này hỏi bạn hiểu framework (Spring, Hibernate, Jackson) chạy thế nào bên dưới. Mỗi câu: đáp án mẫu tiếng Anh, điểm cần nhớ và câu đào sâu.

### Reflection là gì và dùng khi nào?

*"Reflection lets a program inspect and use classes, methods and fields at runtime, without knowing them at compile time. Frameworks like Spring, Hibernate and Jackson use it to create objects, inject dependencies and map fields. It is flexible but slower than a direct call, it bypasses compile-time checks, and it can break encapsulation, so I avoid it in application code and leave it to frameworks."*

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

Cần nhớ: reflection là cách framework "thấy" code của bạn lúc chạy. Cache `Method`/`Field` đã tra cứu, đừng tra lại mỗi lần gọi.

**Câu đào sâu:**

- *Why is reflection slower than a direct call?* → It checks access and argument types on every call, boxes primitives into objects, and the JIT often cannot inline it. Looking up the `Method` is also costly, so frameworks cache it.
- *What does `setAccessible(true)` do and what limits it?* → It turns off the Java access checks so private members can be used. Since Java 9 modules (and strong encapsulation from Java 17) block it for JDK internals unless the package is opened with `--add-opens`.
- *`getDeclaredMethods` vs `getMethods`?* → `getDeclaredMethods` returns all methods declared in that class, including private, but not inherited ones. `getMethods` returns only public methods, including inherited ones.
- *What exceptions does `Method.invoke` throw, and which one hides the real error?* → `InvocationTargetException` wraps any exception thrown by the called method, so you must call `getCause()` to see the real one. `IllegalAccessException` means the access check failed.
- *Can reflection change a `static final` or a `final` field?* → A `final` instance field can be changed after `setAccessible(true)` but the JIT may have inlined the old value, so results are unpredictable. A `static final` constant is inlined by the compiler and effectively cannot be changed. Records and hidden classes reject the change.
- *How does reflection hurt GraalVM native image?* → Native image does a closed-world analysis at build time, so classes used only through reflection are removed unless you list them in reflection configuration. This is why Spring has an ahead-of-time mode that generates that metadata.

### Annotation hoạt động thế nào?

*"An annotation is metadata attached to code. It does nothing by itself: something must read it. The retention policy decides when it is visible: SOURCE for the compiler only, CLASS in the bytecode, RUNTIME through reflection. Frameworks read RUNTIME annotations such as @Transactional or @Entity, while tools like Lombok and MapStruct process them at compile time."*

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

Cần nhớ: annotation chỉ là dữ liệu. `@Transactional` hoạt động nhờ một proxy đọc annotation đó, không phải nhờ chính annotation.

**Câu đào sâu:**

- *Why does `@Transactional` do nothing on a method called from the same class?* → The annotation is read by a proxy around the bean. A call inside the same object skips the proxy, so no transaction starts.
- *Compile-time vs runtime annotation processing: which one and why?* → Compile-time processing (Lombok, MapStruct, Dagger) generates code with no runtime cost and fails early. Runtime processing (Spring, Jackson) is more flexible but costs startup time and needs reflection.
- *What does `@Inherited` do?* → It lets a class inherit an annotation from its superclass. It works only for class annotations, not for methods or interfaces.
- *What is a meta-annotation and where is it used?* → It is an annotation placed on another annotation. `@SpringBootApplication` is composed of `@Configuration`, `@EnableAutoConfiguration` and `@ComponentScan`.
- *Can an annotation attribute be any type?* → No. Only primitives, `String`, `Class`, enums, other annotations and arrays of these, and values must be compile-time constants.

### Generics và type erasure

*"Generics give compile-time type safety. At runtime the type arguments are erased: a List of String and a List of Integer are the same class. The compiler inserts casts, so I cannot do `new T()` or `instanceof List<String>`. For wildcards I follow PECS: producer extends, consumer super."*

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

Cần nhớ: PECS = Producer Extends, Consumer Super. Mảng thì covariant còn generics thì invariant.

**Câu đào sâu:**

- *Why can't I write `new T()` or `new T[10]`?* → T does not exist at runtime because of erasure, so the JVM does not know which class to create. Pass a `Class<T>` or a `Supplier<T>` instead.
- *Why does `List<Object> = new ArrayList<String>()` not compile while `Object[] = new String[1]` does?* → Arrays are covariant and checked at runtime (`ArrayStoreException`). Generics are invariant and checked at compile time, because with erasure no runtime check would exist.
- *How can I read a generic type at runtime despite erasure?* → The signature of fields, methods and superclasses is kept in the class file. A super type token (`new TypeReference<List<Order>>() {}`) uses `getGenericSuperclass()`, which is how Jackson handles generic types.
- *What is heap pollution?* → A variable of a parameterized type points to an object of another type, usually through raw types or unchecked casts. The error appears later as a `ClassCastException` far from the cause.
- *What is a bridge method?* → The compiler adds a synthetic method so an overriding method with a specific type still matches the erased signature of the generic parent. It is why you sometimes see duplicate methods in reflection output.

### ClassLoader và quá trình nạp lớp

*"A class is loaded lazily by a ClassLoader. Loading goes through three stages: loading, linking (verify, prepare, resolve) and initialization. ClassLoaders use parent delegation: a loader asks its parent first, so core classes like java.lang.String cannot be replaced. The same class loaded by two loaders is two different types, which causes ClassCastException and explains hot reload and container isolation."*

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

Cần nhớ: lớp được định danh bằng cặp (tên lớp, ClassLoader). Nạp muộn nên lỗi thiếu lớp chỉ lộ khi chạy tới dòng đó.

**Câu đào sâu:**

- *What is parent delegation and what does it protect?* → A loader first asks its parent and only loads the class itself if the parent cannot. It stops application code from replacing core classes such as `java.lang.Object`.
- *`ClassNotFoundException` vs `NoClassDefFoundError`?* → The first is an exception from an explicit load such as `Class.forName` that finds no class. The second is an error: the class was there at compile time but is missing or failed to initialize at runtime.
- *When exactly does a class get initialized?* → On first `new`, first access to a static member that is not a compile-time constant, or first static method call, and when a subclass is initialized. Merely declaring a variable does not trigger it.
- *Why would a web container use separate ClassLoaders per application?* → So two applications can use different versions of the same library without conflict, and one application can be unloaded and redeployed. The cost is that classes are not shared, which raises memory use.
- *What causes a memory leak around ClassLoaders?* → A class and its loader are collected only when nothing references them. A static field, a thread or a `ThreadLocal` from the old application that outlives redeploy keeps the whole loader and all its classes in Metaspace.

### Java Memory Model và happens-before

*"The Java Memory Model defines when one thread is guaranteed to see another thread's writes. Without synchronization, the compiler and CPU may reorder instructions and keep values in caches, so a thread can read stale data. A happens-before relationship, created by synchronized, volatile, Thread.start/join and final fields, guarantees visibility and ordering."*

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

Cần nhớ: có hai việc khác nhau. **Visibility** (thread khác thấy giá trị mới) và **atomicity** (thao tác không bị xen giữa). `volatile` chỉ cho visibility, `count++` vẫn không an toàn.

**Câu đào sâu:**

- *Why is `volatile int count; count++` not thread-safe?* → `count++` is read, add, write: three steps. `volatile` makes each read and write visible but another thread can slip in between. Use `AtomicInteger` or a lock.
- *What does `volatile` guarantee besides visibility?* → It forbids reordering around the access: writes before a volatile write are visible to a thread that reads the volatile. This is why it is enough to publish a fully built object through a volatile reference.
- *Why does double-checked locking need `volatile`?* → Without it, another thread can see the singleton reference before the constructor finished, because the reference assignment can be reordered before field initialization. `volatile` prevents that.
- *What is safe publication?* → Making an object visible to other threads together with all its fields. Ways: a `final` field, a `volatile` or `AtomicReference`, a lock, or a thread-safe collection.
- *What is a data race and is it always a bug?* → Two threads access the same variable, at least one writes, and there is no happens-before between them. The JMM allows surprising results, so treat it as a bug even if tests pass.
- *How does a `ThreadLocal` relate to the memory model?* → It avoids sharing: each thread has its own copy, so no visibility rule is needed. The risk is stale values with thread pools, so call `remove()` in a `finally` block.
