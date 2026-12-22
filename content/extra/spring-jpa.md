<!-- after: Spring và Spring Boot core -->
## Spring MVC, Boot và JPA bổ sung

Phần này kiểm tra bạn có hiểu một request đi qua Spring thế nào, Boot khởi động ra sao, và JPA quản lý entity thế nào.

### Luồng request trong Spring MVC

**Q:** Walk me through how Spring MVC handles a request.

**Trả lời:** Request đi qua các servlet filter rồi tới DispatcherServlet, đóng vai front controller. Nó hỏi HandlerMapping xem method controller nào khớp URL, chạy interceptor, dùng HttpMessageConverter để chuyển body (ví dụ JSON thành object), gọi controller, rồi chuyển kết quả trả về thành JSON. Nếu có exception, HandlerExceptionResolver xử lý, thường là `@ControllerAdvice` của mình.

*"A request passes the servlet filters and reaches the DispatcherServlet, the front controller. It asks HandlerMapping which controller method matches the URL, runs the interceptors, and uses HttpMessageConverters to turn the body, say JSON, into an object. Then it calls the controller and converts the return value back to JSON. Exceptions go to a HandlerExceptionResolver, usually my @ControllerAdvice."*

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

- *Filter vs Interceptor vs AOP aspect?* → A filter works on the raw servlet request, before Spring MVC. An interceptor wraps controller calls and knows the handler. An aspect works on any Spring bean method, not only controllers.
  VI: Filter làm việc với request servlet thô, trước Spring MVC. Interceptor bọc quanh lời gọi controller và biết handler nào được gọi. Aspect áp dụng cho method của bất kỳ bean Spring nào, không chỉ controller.
- *Where does bean validation happen?* → When an argument has `@Valid`, the argument resolver validates it right after binding. A failure throws `MethodArgumentNotValidException`, which my `@ControllerAdvice` turns into a 400.
  VI: Khi tham số có `@Valid`, argument resolver kiểm tra nó ngay sau khi bind dữ liệu. Sai thì ném `MethodArgumentNotValidException`, và `@ControllerAdvice` chuyển thành response 400.
- *How is one request handled by threads?* → The servlet container, Tomcat, uses a thread pool; in the classic model one thread handles the whole request. A blocking call holds that thread, so slow downstream calls can exhaust the pool.
  VI: Servlet container (Tomcat) dùng thread pool; ở mô hình truyền thống, một thread xử lý trọn một request. Lời gọi blocking giữ thread đó, nên service phía sau chậm có thể làm cạn pool.
- *`@Controller` vs `@RestController`?* → `@RestController` is `@Controller` plus `@ResponseBody`, so return values are written as the response body (JSON) instead of being treated as view names.
  VI: `@RestController` là `@Controller` cộng `@ResponseBody`, nên giá trị trả về được ghi thẳng ra body (JSON) thay vì bị hiểu là tên view.
- *How does Spring pick the JSON converter?* → From the `Accept` header and the return type, among the registered converters such as Jackson. If none matches, it returns 406 or 415.
  VI: Dựa vào header `Accept` và kiểu trả về, chọn trong các converter đã đăng ký như Jackson. Không có cái nào khớp thì trả 406 hoặc 415.

### Spring Boot khởi động thế nào?

**Q:** What happens when a Spring Boot application starts?

**Trả lời:** `SpringApplication.run` tạo ApplicationContext, nạp auto-configuration từ classpath theo điều kiện, tạo mọi singleton bean, khởi động web server nhúng như Tomcat, rồi phát `ApplicationReadyEvent`. Khởi động chậm chủ yếu do quét component, tạo bean và auto-configuration, nên em thu hẹp phạm vi quét và bật lazy initialization ở chỗ có lợi.

*"SpringApplication.run creates the ApplicationContext, loads auto-configuration from the classpath based on conditions, creates all singleton beans, starts the embedded web server, like Tomcat, and publishes ApplicationReadyEvent. Startup is slow mostly because of component scanning, bean creation and auto-configuration, so I narrow the scan and use lazy initialization where it helps."*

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

- *Why does the app fail at startup instead of at the first request?* → Singleton beans are created eagerly at startup, so a missing dependency, a bad config value or a circular dependency stops the app early. That's safer than failing under production traffic.
  VI: Singleton bean được tạo ngay lúc khởi động, nên thiếu phụ thuộc, sai cấu hình hay vòng phụ thuộc đều làm app dừng sớm. Như vậy an toàn hơn là lỗi khi đang có traffic thật.
- *How can I speed up startup?* → Narrow `@ComponentScan`, remove unused starters, enable lazy initialization, avoid heavy work in `@PostConstruct`, and consider AOT or native images for very fast starts.
  VI: Thu hẹp `@ComponentScan`, bỏ starter không dùng, bật lazy initialization, tránh việc nặng trong `@PostConstruct`, và cân nhắc AOT hoặc native image nếu cần khởi động rất nhanh.
- *`CommandLineRunner` vs `ApplicationReadyEvent`?* → Runners execute during startup, before the app is marked ready. `ApplicationReadyEvent` is published once everything has started, which makes it a good place for warm-up or registering with service discovery.
  VI: Runner chạy trong lúc khởi động, trước khi app được coi là sẵn sàng. `ApplicationReadyEvent` phát ra sau khi mọi thứ đã chạy, là chỗ tốt để warm-up hoặc đăng ký với service discovery.
- *How do profiles change what gets loaded?* → `spring.profiles.active` selects `application-<profile>.yml` and activates beans marked `@Profile`, so one build runs with different settings per environment.
  VI: `spring.profiles.active` chọn file `application-<profile>.yml` và bật các bean có `@Profile` tương ứng, nhờ đó một bản build chạy với cấu hình khác nhau cho từng môi trường.
- *What does the actuator health endpoint check?* → Health indicators such as the database, disk and message broker. Orchestrators use it for readiness and liveness checks, so a failing dependency can take the instance out of rotation.
  VI: Các health indicator như database, ổ đĩa và message broker. Orchestrator dùng nó để kiểm tra readiness và liveness, nên khi một phụ thuộc lỗi, instance có thể bị rút khỏi vòng nhận traffic.

### Vòng đời entity JPA, lazy loading và dirty checking

**Q:** Explain the JPA entity lifecycle, lazy loading and dirty checking.

**Trả lời:** Entity JPA có bốn trạng thái: new (transient), managed (gắn với persistence context), detached và removed. Trong transaction, persistence context theo dõi các entity managed, nên chỉ cần đổi field là đủ: lúc flush, Hibernate so entity với bản chụp ban đầu (dirty checking) rồi tự chạy UPDATE. Association lazy được nạp ở lần truy cập đầu, và chỉ hoạt động khi session còn mở.

*"A JPA entity is in one of four states: new, or transient; managed, meaning attached to a persistence context; detached; or removed. Inside a transaction the persistence context tracks managed entities, so changing a field is enough. At flush, Hibernate compares the entity with its snapshot, which is dirty checking, and issues the UPDATE. Lazy associations load on first access, and only while the session is open."*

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

Cần nhớ: gọi `save()` trên entity đang managed là thừa. `LazyInitializationException` xảy ra khi đụng tới association lazy sau khi session đã đóng.

**Câu đào sâu:**

- *`persist` vs `merge`?* → `persist` makes a new entity managed. `merge` copies a detached entity's state onto a managed instance and returns that instance, so I must use the returned object.
  VI: `persist` biến entity mới thành managed. `merge` chép trạng thái của entity detached sang một instance managed và trả về instance đó, nên phải dùng object được trả về.
- *When does Hibernate actually run the SQL?* → At flush: before a query that might be affected (in auto flush mode), on commit, or when I call `flush()`. So an `INSERT` often runs at commit, not at `save`.
  VI: Lúc flush: trước một query có thể bị ảnh hưởng (ở chế độ auto flush), lúc commit, hoặc khi gọi `flush()`. Vì vậy `INSERT` thường chạy lúc commit chứ không phải lúc `save`.
- *Why is `GenerationType.IDENTITY` a problem for batch inserts?* → The id comes from the database on each insert, so Hibernate must insert immediately and can't batch. `SEQUENCE` with an allocation size allows batching.
  VI: Id do DB sinh ở mỗi lần insert, nên Hibernate phải insert ngay và không gom batch được. Dùng `SEQUENCE` với allocation size thì batch được.
- *What is open-in-view, and why turn it off?* → It keeps the session open while the view renders, so lazy loading works in controllers. But it holds a connection longer and hides N+1 queries. I turn it off and fetch what I need in the service.
  VI: Nó giữ session mở trong lúc render view để lazy loading chạy được ở controller. Nhưng nó giữ connection lâu hơn và che giấu N+1 query. Em tắt nó và nạp đủ dữ liệu cần ở tầng service.
- *How do I avoid exposing entities in the API?* → Map them to DTOs. Entities can leak internal fields, trigger lazy loading during serialization, and tie the API to the schema.
  VI: Chuyển sang DTO. Entity có thể lộ field nội bộ, kích hoạt lazy loading khi serialize, và buộc API dính chặt vào schema DB.

### Hibernate cache: L1 và L2

**Q:** What are Hibernate's first-level and second-level caches?

**Trả lời:** Cache cấp 1 chính là persistence context: trong một session, nạp cùng một id hai lần thì nhận cùng một object với một query. Nó luôn bật và gắn với từng session. Cache cấp 2 dùng chung giữa các session và phải bật kèm provider như Ehcache hoặc Redis. Em chỉ dùng nó cho dữ liệu chủ yếu là đọc, vì nó kéo theo bài toán invalidation và nhất quán.

*"The first-level cache is the persistence context itself: within one session, loading the same id twice gives the same object with one query. It's always on and per session. The second-level cache is shared across sessions and must be enabled with a provider, like Ehcache or Redis. I only use it for read-mostly data, because it brings invalidation and consistency problems."*

```java
@Cacheable                 // L2: hibernate.cache.use_second_level_cache=true
@Entity class Country { @Id Long id; String name; }   // dữ liệu tham chiếu, ít khi đổi
```

| | Cache cấp 1 (L1) | Cache cấp 2 (L2) |
| --- | --- | --- |
| Phạm vi | Một session / transaction | Toàn ứng dụng (mọi session) |
| Bật | Luôn bật | Phải cấu hình provider và đánh dấu entity |
| Rủi ro | Dữ liệu cũ trong cùng transaction | Dữ liệu cũ giữa các instance, cần chiến lược invalidation |

Cần nhớ: muốn cache dùng chung giữa nhiều instance của service, thường dùng Redis (cache-aside) ở tầng ứng dụng, dễ kiểm soát hơn L2.

**Câu đào sâu:**

- *Does the L1 cache help with N+1?* → Only partly. It avoids reloading the same entity within a session, but each different id still costs a query. Use fetch joins or batch fetching.
  VI: Chỉ một phần. Nó tránh nạp lại cùng entity trong một session, nhưng mỗi id khác vẫn tốn một query. Hãy dùng fetch join hoặc batch fetching.
- *What is the query cache?* → A cache of query results, stored as ids, that relies on the L2 cache for the entities. It's invalidated whenever the table changes, so it only works for tables that rarely change.
  VI: Là cache kết quả query (lưu danh sách id), dựa vào L2 để lấy entity. Nó bị xóa mỗi khi bảng thay đổi, nên chỉ có ích với bảng rất ít đổi.
- *Why can the L2 cache return stale data in a cluster?* → Each instance keeps its own copy unless the provider is distributed, so a write on one node isn't seen by others until invalidation or expiry.
  VI: Mỗi instance giữ bản sao riêng, trừ khi provider là loại phân tán, nên ghi ở node này thì node khác chưa thấy cho đến khi bị invalidate hoặc hết hạn.
- *When is it better to use Redis directly?* → When I need control over keys, TTLs and invalidation, want to cache DTOs or computed results, or need one cache shared by many services.
  VI: Khi cần tự kiểm soát key, TTL và invalidation, muốn cache DTO hay kết quả đã tính, hoặc cần một cache dùng chung cho nhiều service.

### Bean Validation

**Q:** How do you validate request input in Spring?

**Trả lời:** Bean Validation khai báo ràng buộc bằng annotation như `@NotNull`, `@Size`, `@Email` trên field hoặc tham số, và một validator kiểm tra chúng. Trong Spring, em thêm `@Valid` cho request body; framework kiểm tra trước khi method chạy, và `@ControllerAdvice` chuyển lỗi thành response 400. Em vẫn giữ cùng quy tắc ở database, vì API không phải con đường duy nhất để dữ liệu đi vào.

*"Bean Validation declares constraints with annotations like @NotNull, @Size and @Email on fields or parameters, and a validator checks them. In Spring I put @Valid on the request body; the framework validates it before my method runs, and a @ControllerAdvice turns a failure into a 400 response. I still enforce the same rules in the database, because the API isn't the only way data gets in."*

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

Cần nhớ: validate ở biên (controller) để bắt lỗi đầu vào; quy tắc nghiệp vụ (như đủ tồn kho) thì kiểm tra trong service.

**Câu đào sâu:**

- *`@Valid` vs `@Validated`?* → `@Valid` is the standard annotation and triggers nested validation. `@Validated` is Spring's own, and also supports validation groups and method-level validation on beans.
  VI: `@Valid` là annotation chuẩn và kích hoạt kiểm tra lồng nhau. `@Validated` là của Spring, hỗ trợ thêm validation group và kiểm tra ở cấp method trên bean.
- *How do I write a custom constraint?* → Create an annotation marked `@Constraint(validatedBy = X.class)` and a class that implements `ConstraintValidator`. It's the right place for reusable format rules.
  VI: Tạo một annotation có `@Constraint(validatedBy = X.class)` và một class cài `ConstraintValidator`. Đây là chỗ hợp lý cho các quy tắc định dạng dùng lại nhiều nơi.
- *Why keep database constraints as well?* → Other paths, like batch jobs, other services or manual fixes, can write data, and race conditions can slip past an application check. A unique index is the only real guarantee of uniqueness.
  VI: Các đường khác như batch job, service khác hay sửa tay vẫn ghi được dữ liệu, và race condition có thể lọt qua kiểm tra ở ứng dụng. Unique index là thứ duy nhất thật sự đảm bảo không trùng.
- *Validation error vs business error?* → Validation is about the shape of the input and returns 400 with field errors. A business rule failure, like insufficient stock, depends on current state and usually returns 409 or 422.
  VI: Validation là về hình thức đầu vào, trả 400 kèm lỗi từng field. Lỗi nghiệp vụ, như không đủ tồn kho, phụ thuộc trạng thái hiện tại và thường trả 409 hoặc 422.
