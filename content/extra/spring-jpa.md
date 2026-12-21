<!-- after: Spring và Spring Boot core -->
## Spring MVC, Boot và JPA bổ sung

Phần này hỏi bạn hiểu một request đi qua Spring thế nào, Boot khởi động ra sao, và JPA quản lý entity thế nào.

### Luồng request trong Spring MVC

*"A request first reaches the DispatcherServlet, the front controller. It asks HandlerMapping which controller method matches the URL, runs interceptors, resolves arguments with HttpMessageConverters (for example JSON to an object), calls the controller, and converts the return value back to JSON. Exceptions go to a HandlerExceptionResolver, usually my @ControllerAdvice."*

```
Client → Servlet Filter (security, logging)
       → DispatcherServlet
       → HandlerMapping (tìm controller method)
       → Interceptor.preHandle
       → ArgumentResolver / MessageConverter (JSON → object, validation)
       → @RestController method
       → MessageConverter (object → JSON)
       → Interceptor.postHandle / afterCompletion
       → Client
```

| Thành phần | Việc làm |
| --- | --- |
| Filter | Chạy trước DispatcherServlet, thuộc servlet container (Spring Security nằm ở đây) |
| Interceptor | Chạy trong Spring MVC, quanh controller |
| `@ControllerAdvice` | Bắt exception tập trung, trả lỗi đồng nhất |
| `HttpMessageConverter` | Chuyển body JSON và object hai chiều |

Cần nhớ: Filter nằm ngoài Spring MVC, Interceptor nằm trong. Lỗi xác thực (401) thường phát sinh ở Filter, trước khi tới controller.

**Câu đào sâu:**

- *Filter vs Interceptor vs AOP aspect?* → A filter works on the raw servlet request before Spring MVC. An interceptor works around controller calls and knows the handler. An aspect works on any Spring bean method, not only controllers.
- *Where does bean validation happen?* → When an argument is annotated with `@Valid`, the argument resolver validates it after binding. A failure throws `MethodArgumentNotValidException`, which my `@ControllerAdvice` turns into a 400 response.
- *How is one request handled by threads?* → The servlet container (Tomcat) uses a thread pool, one thread per request for the whole flow in the classic model. A blocking call holds that thread, so slow downstream calls can exhaust the pool.
- *`@Controller` vs `@RestController`?* → `@RestController` is `@Controller` plus `@ResponseBody`, so return values are written as the response body (JSON) rather than resolved as view names.
- *How does Spring pick the JSON converter?* → From the `Accept` header and the return type, using the registered converters such as Jackson. If none matches it answers 406 or 415.

### Spring Boot khởi động thế nào?

*"SpringApplication.run creates an ApplicationContext, loads auto-configuration from the classpath based on conditions, creates all singleton beans, starts the embedded web server such as Tomcat, and then publishes ApplicationReadyEvent. Startup is slow mostly because of component scanning, bean creation and auto-configuration, so I limit the scan and use lazy initialization where it helps."*

```java
@SpringBootApplication      // = @Configuration + @EnableAutoConfiguration + @ComponentScan
public class App {
    public static void main(String[] args) { SpringApplication.run(App.class, args); }
}
```

| Bước | Việc làm |
| --- | --- |
| 1 | Tạo `SpringApplication`, đoán loại ứng dụng (servlet, reactive, none) |
| 2 | Đọc cấu hình: `application.yml`, biến môi trường, tham số dòng lệnh |
| 3 | Tạo `ApplicationContext`, quét `@Component`, nạp auto-configuration |
| 4 | Tạo các singleton bean (chạy `@PostConstruct`) |
| 5 | Khởi động web server nhúng, mở cổng |
| 6 | Chạy `CommandLineRunner`, phát `ApplicationReadyEvent` |

Cần nhớ: web server nhúng khởi động gần cuối. Nếu một bean lỗi thì ứng dụng không bao giờ mở cổng.

**Câu đào sâu:**

- *Why does the app fail at startup instead of at the first request?* → Singleton beans are created eagerly at startup, so a missing dependency, a bad config value or a circular dependency stops the app early, which is safer than failing in production traffic.
- *How can I speed up startup?* → Narrow `@ComponentScan`, remove unused starters, enable lazy initialization, avoid heavy work in `@PostConstruct`, and consider AOT or native images for very fast starts.
- *What is the difference between `CommandLineRunner` and `ApplicationReadyEvent`?* → Runners execute during startup before the app is marked ready. `ApplicationReadyEvent` is published after everything started, a good place for warm-up or registering with service discovery.
- *How do profiles change what is loaded?* → `spring.profiles.active` selects `application-<profile>.yml` and activates beans marked `@Profile`, so one build can run with different settings per environment.
- *What does the actuator health endpoint check?* → Health indicators such as the database, disk and message broker. Orchestrators use it for readiness and liveness checks, so a failing dependency can take the instance out of rotation.

### Vòng đời entity JPA, lazy loading và dirty checking

*"A JPA entity is in one of four states: new (transient), managed (attached to a persistence context), detached, or removed. Inside a transaction the persistence context tracks managed entities, so changing a field is enough: at flush Hibernate compares the entity with its snapshot (dirty checking) and issues the UPDATE. Lazy associations are loaded on first access and only work while the session is open."*

```java
@Transactional
public void rename(Long id, String name) {
    Customer c = repo.findById(id).orElseThrow();   // managed
    c.setName(name);                                // không cần gọi save()
}                                                    // commit → flush → UPDATE customer SET name=? WHERE id=?
```

| Trạng thái | Ý nghĩa | Chuyển bằng |
| --- | --- | --- |
| New / transient | Mới tạo bằng `new`, chưa gắn session | `persist` → managed |
| Managed | Được theo dõi, thay đổi sẽ tự lưu khi flush | Ra khỏi transaction → detached |
| Detached | Đã rời session, không theo dõi | `merge` → managed |
| Removed | Đã đánh dấu xoá | Flush → xoá khỏi DB |

Cần nhớ: `save()` trên entity đang managed không cần thiết. `LazyInitializationException` xảy ra khi đụng vào association lazy sau khi session đóng.

**Câu đào sâu:**

- *`persist` vs `merge`?* → `persist` makes a new entity managed. `merge` copies the state of a detached entity onto a managed instance and returns that instance, so I must use the returned object.
- *When does Hibernate actually run the SQL?* → At flush: before a query that may be affected (in auto flush mode), on commit, or when I call `flush()`. So an `INSERT` often runs at commit, not at `save`.
- *Why is `GenerationType.IDENTITY` a problem for batch inserts?* → The id comes from the database on each insert, so Hibernate must insert immediately and cannot batch. `SEQUENCE` with an allocation size allows batching.
- *What is the open-in-view setting and why turn it off?* → It keeps the session open during view rendering so lazy loading works in controllers, but it holds a connection longer and hides N+1 queries. I disable it and fetch what I need in the service.
- *How do I avoid exposing entities in the API?* → Map to DTOs. Entities can leak internal fields, trigger lazy loading while serializing, and tie the API to the schema.

### Hibernate cache: L1 và L2

*"The first-level cache is the persistence context itself: inside one session, loading the same id twice gives the same object with one query. It is always on and per session. The second-level cache is shared across sessions and must be enabled with a provider such as Ehcache or Redis. I use it only for read-mostly data, because it adds invalidation and consistency problems."*

```java
@Cacheable                 // L2: hibernate.cache.use_second_level_cache=true
@Entity class Country { @Id Long id; String name; }   // dữ liệu tham chiếu, ít khi đổi
```

| | Cache cấp 1 (L1) | Cache cấp 2 (L2) |
| --- | --- | --- |
| Phạm vi | Một session / transaction | Toàn ứng dụng (mọi session) |
| Bật | Luôn bật | Phải cấu hình provider và đánh dấu entity |
| Rủi ro | Dữ liệu cũ trong cùng transaction | Dữ liệu cũ giữa các instance, cần chiến lược invalidation |

Cần nhớ: cache giữa nhiều instance của service thì thường dùng Redis (cache-aside) ở tầng ứng dụng, dễ kiểm soát hơn L2.

**Câu đào sâu:**

- *Does the L1 cache help the N+1 problem?* → Only partly: it avoids reloading the same entity within a session, but each different id still costs a query. Use fetch joins or batch fetching.
- *What is the query cache?* → A cache of query results (ids) that depends on the L2 cache for the entities. It is invalidated when the table changes, so it works only for rarely changing tables.
- *Why can the L2 cache return stale data in a cluster?* → Each instance keeps its own copy unless the provider is distributed, so a write on one node is not seen by others until invalidation or expiry.
- *When is it better to use Redis directly?* → When I need to control keys, TTLs and invalidation, cache DTOs or computed results, or share a cache across many services.

### Bean Validation

*"Bean Validation declares constraints with annotations such as @NotNull, @Size and @Email on fields or parameters, and a validator checks them. In Spring I add @Valid on the request body, the framework validates it before my method runs, and a @ControllerAdvice turns the failure into a 400 response. I still enforce the same rules in the database, because the API is not the only way data gets in."*

```java
record CreateOrder(@NotBlank String customerId,
                   @NotEmpty List<@Valid Line> lines) {}

@PostMapping("/orders")
ResponseEntity<?> create(@Valid @RequestBody CreateOrder req) { ... }
```

| Annotation | Kiểm tra |
| --- | --- |
| `@NotNull` | Không null (chuỗi rỗng vẫn qua) |
| `@NotBlank` | Chuỗi không null, không rỗng, không toàn khoảng trắng |
| `@NotEmpty` | Collection/chuỗi không rỗng |
| `@Size`, `@Min`, `@Max` | Độ dài hoặc khoảng giá trị |
| `@Pattern`, `@Email` | Theo regex hoặc định dạng email |

Cần nhớ: validate ở biên (controller) cho lỗi đầu vào, còn quy tắc nghiệp vụ (đủ tồn kho) kiểm tra trong service.

**Câu đào sâu:**

- *`@Valid` vs `@Validated`?* → `@Valid` is the standard annotation and triggers nested validation. `@Validated` is Spring's and also supports validation groups and method-level validation on beans.
- *How do I write a custom constraint?* → Create an annotation marked `@Constraint(validatedBy = X.class)` and a class implementing `ConstraintValidator`. It is the right place for reusable format rules.
- *Why still keep database constraints?* → Other code paths (batch jobs, other services, manual fixes) can write data, and race conditions can pass an application check. A unique index is the only real guard for uniqueness.
- *What is the difference between a validation error and a business error?* → Validation is about the shape of input and returns 400 with field errors. A business rule failure (insufficient stock) depends on state and usually returns 409 or 422.
