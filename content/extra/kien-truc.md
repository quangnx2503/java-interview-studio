<!-- after: So sánh chuyên sâu: database, messaging, kiến trúc -->
## Kiến trúc phần mềm

Các câu kiến trúc cho vị trí Senior và Tech Lead: khi nào tách service, chia ranh giới thế nào, DDD và hexagonal trong Spring, hệ thống hướng sự kiện, và cách trả lời một câu system design. Người phỏng vấn ít khi tìm một đáp án đúng; họ nghe bạn nêu đánh đổi và lý do chọn.

Nguồn tham khảo (đọc để mở rộng, nội dung chương được viết lại theo cách riêng):

- [Martin Fowler: Microservice Prerequisites, MonolithFirst, StranglerFigApplication](https://martinfowler.com/microservices/)
- [microservices.io: patterns (database per service, saga, API composition)](https://microservices.io/patterns/)
- [Alistair Cockburn: Hexagonal Architecture](https://alistair.cockburn.us/hexagonal-architecture/)
- [Martin Fowler: What do you mean by "Event-Driven"?](https://martinfowler.com/articles/201701-event-driven.html)
- [Spring Modulith reference](https://docs.spring.io/spring-modulith/reference/)

### Modular monolith hay microservices

**Q:** Would you start with a monolith or microservices? When do you split?

**Trả lời:** Với một đội nhỏ và nghiệp vụ còn thay đổi nhiều, tôi bắt đầu bằng modular monolith: một ứng dụng deploy một lần, nhưng chia module rõ ràng theo nghiệp vụ, mỗi module có API nội bộ và dữ liệu riêng, không gọi thẳng vào bên trong nhau. Microservices đáng giá khi có lý do cụ thể: nhiều đội cần deploy độc lập, một phần cần scale hoặc công nghệ khác hẳn, hoặc cần cô lập lỗi. Cái giá là mạng, nhất quán dữ liệu, giám sát và vận hành phức tạp hơn nhiều. Module đã tách gọn thì sau này tách thành service dễ hơn rất nhiều.

*"With a small team and a domain that's still changing, I start with a modular monolith: one deployable, but with clear modules by business area, each with its own internal API and data, and no reaching into each other's internals. Microservices pay off when there's a concrete reason: several teams need to deploy independently, one part needs very different scaling or technology, or failures need isolating. The price is networking, data consistency, monitoring and much heavier operations. Clean modules make a later split far easier."*

| | Modular monolith | Microservices |
| --- | --- | --- |
| Deploy | Một lần cho cả ứng dụng | Từng service độc lập |
| Gọi nhau | Gọi method, cùng transaction | Qua mạng, có thể lỗi, cần timeout |
| Dữ liệu | Một DB, chia schema theo module | Mỗi service một DB |
| Hợp với | Đội nhỏ, nghiệp vụ đang đổi | Nhiều đội, ranh giới đã ổn định |

Cần nhớ: microservices giải bài toán tổ chức (nhiều đội) nhiều hơn bài toán kỹ thuật. "Microservices để scale" chỉ đúng khi các phần thật sự cần scale khác nhau.

**Câu đào sâu:**

- *How do you keep a monolith modular over time?* → Package by business module, expose only a small public API per module, forbid cross-module access to internals with ArchUnit or Spring Modulith tests, and communicate through events where possible.
  VI: Chia package theo module nghiệp vụ, mỗi module chỉ lộ ra một API công khai nhỏ, cấm truy cập vào bên trong module khác bằng test ArchUnit hoặc Spring Modulith, và giao tiếp qua event khi có thể.
- *What is a distributed monolith?* → Services that must be deployed together because they share a database or call each other synchronously in long chains. You get the costs of microservices without the independence.
  VI: Các service phải deploy cùng nhau vì dùng chung database hoặc gọi nhau đồng bộ thành chuỗi dài. Bạn chịu mọi chi phí của microservices mà không có sự độc lập.
- *What must be in place before going to microservices?* → Automated CI/CD, centralised logging, metrics and tracing, health checks, and a team that can operate it. Without them, debugging across services is painful.
  VI: CI/CD tự động, log tập trung, metric và tracing, health check, và một đội đủ sức vận hành. Thiếu những thứ đó thì debug qua nhiều service rất cực.

### Chia ranh giới service thế nào

**Q:** How do you decide the boundaries between services?

**Trả lời:** Tôi chia theo năng lực nghiệp vụ, không theo tầng kỹ thuật hay theo bảng dữ liệu. Một service tốt sở hữu một nghiệp vụ trọn vẹn cùng dữ liệu của nó: đơn hàng, tồn kho, thanh toán, giao hàng. Dấu hiệu ranh giới đúng: phần lớn thay đổi chỉ chạm một service, service ít phải gọi đồng bộ sang nhau, và mỗi service có một đội chịu trách nhiệm rõ. Nếu hai service luôn phải đổi và deploy cùng nhau, hoặc gọi qua lại liên tục, thì ranh giới đang sai và nên gộp lại.

*"I split by business capability, not by technical layer or by table. A good service owns a whole piece of the business and its data: orders, stock, payments, shipping. Signs of a good boundary: most changes touch one service, services rarely need synchronous calls to each other, and each has a clear owning team. If two services always change and deploy together, or call each other constantly, the boundary is wrong and they should probably merge."*

Dấu hiệu ranh giới sai:

- Thêm một field phải sửa ba service.
- Service A không làm được gì nếu B chết.
- Hai service đọc ghi cùng một bảng.
- Service đặt tên theo tầng: "database-service", "validation-service".

Cần nhớ: ranh giới nên theo bounded context của DDD. Ngôn ngữ thay đổi (cùng chữ "sản phẩm" nhưng nghĩa khác) là dấu hiệu của một ranh giới.

**Câu đào sâu:**

- *What's wrong with a service per table?* → It creates chatty services with no business logic of their own, and every use case needs several network calls and distributed transactions.
  VI: Nó tạo ra các service nói chuyện liên tục mà không có logic nghiệp vụ riêng, và mỗi use case cần nhiều lời gọi mạng cùng transaction phân tán.
- *How does Conway's law apply here?* → Systems mirror the communication structure of the teams that build them. Align service boundaries with team boundaries, or the architecture will drift towards the org chart anyway.
  VI: Hệ thống phản chiếu cấu trúc giao tiếp của các đội xây dựng nó. Hãy cho ranh giới service khớp với ranh giới đội, nếu không kiến trúc cũng sẽ dần trôi theo sơ đồ tổ chức.
- *How do you handle a query that needs data from several services?* → Compose it in an API layer for small cases, or keep a read model fed by events (CQRS) when it's frequent or heavy.
  VI: Ghép dữ liệu ở một tầng API cho trường hợp nhỏ, hoặc duy trì một read model được cập nhật từ event (CQRS) khi truy vấn thường xuyên hoặc nặng.

### Strangler fig: tách dần hệ thống cũ

**Q:** How would you migrate a large legacy system to a new architecture?

**Trả lời:** Tôi tránh viết lại toàn bộ một lần vì rủi ro rất cao và lâu ngày không có giá trị nào tới tay người dùng. Thay vào đó dùng mẫu strangler fig: đặt một lớp định tuyến (gateway hoặc proxy) trước hệ thống cũ, rồi tách từng chức năng một sang hệ thống mới, chuyển traffic của chức năng đó sang, chạy ổn rồi mới làm phần tiếp theo. Chọn phần đầu tiên vừa có giá trị vừa ít phụ thuộc. Trong lúc chuyển, dữ liệu có thể phải đồng bộ hai chiều, nên cần đối soát và luôn có đường quay lại.

*"I avoid a big-bang rewrite because it's very risky and delivers nothing to users for a long time. Instead I use the strangler fig pattern: put a routing layer, a gateway or proxy, in front of the old system, then move one function at a time to the new system, switch that function's traffic over, and only move on once it's stable. I pick a first piece that's valuable but has few dependencies. During the move, data may need syncing both ways, so I need reconciliation and always a way back."*

Các bước:

1. Đặt gateway trước hệ thống cũ; mọi traffic đi qua nó.
2. Chọn một chức năng, viết bản mới, đọc dữ liệu qua anti-corruption layer.
3. Chuyển traffic dần (theo % hoặc theo nhóm người dùng), so sánh kết quả.
4. Hệ thống cũ không còn ai gọi chức năng đó thì xoá code cũ.

Cần nhớ: mỗi bước phải nhỏ, đảo ngược được và mang lại giá trị. Xoá code cũ là một phần của kế hoạch, không phải việc "để sau".

**Câu đào sâu:**

- *What is an anti-corruption layer?* → A translation layer between the new model and the legacy one, so the old system's names and quirks don't leak into the new code.
  VI: Một tầng chuyển đổi giữa mô hình mới và mô hình cũ, để tên gọi và điểm kỳ quặc của hệ thống cũ không lọt vào code mới.
- *How do you check the new path is correct before switching?* → Run it in shadow mode: send real traffic to both, return the old result, and compare outputs. Switch when the differences are understood.
  VI: Chạy ở chế độ shadow: gửi traffic thật tới cả hai, trả kết quả của hệ thống cũ, rồi so sánh đầu ra. Chuyển khi đã hiểu hết các điểm khác biệt.
- *Where do you start: the edge or the core?* → Usually at the edge with a well-bounded function, like notifications or reporting, to prove the pipeline before touching the core transaction flow.
  VI: Thường bắt đầu từ rìa với một chức năng có ranh giới rõ, như thông báo hay báo cáo, để chứng minh quy trình trước khi đụng vào luồng giao dịch lõi.

### Database per service và database dùng chung

**Q:** Why should each microservice have its own database?

**Trả lời:** Nếu nhiều service cùng đọc ghi một database thì schema trở thành hợp đồng chung: đổi một cột có thể làm hỏng service khác, và không service nào deploy độc lập được nữa. Mỗi service sở hữu dữ liệu của mình và chỉ cho bên ngoài truy cập qua API hoặc event. Cái giá là không còn JOIN hay transaction qua nhiều service: truy vấn ghép phải làm ở tầng API hoặc qua read model, còn nhất quán giữa các service dùng saga và outbox, chấp nhận nhất quán sau cùng.

*"If several services read and write one database, the schema becomes a shared contract: changing a column can break another service, and no one can deploy independently anymore. Each service owns its data and exposes it only through an API or events. The cost is no more joins or transactions across services: combined queries happen in an API layer or a read model, and cross-service consistency uses sagas and the outbox pattern, accepting eventual consistency."*

| | Database dùng chung | Database per service |
| --- | --- | --- |
| JOIN, transaction | Dễ | Không có qua service |
| Đổi schema | Ảnh hưởng mọi service | Chỉ service sở hữu |
| Deploy độc lập | Không thật sự | Có |
| Nhất quán | Ngay lập tức | Sau cùng (saga, outbox) |

Cần nhớ: "một database server" vẫn được, miễn mỗi service có schema riêng và không ai đọc schema của người khác. Xem thêm thẻ [Saga và Outbox](#/learn/saga-va-outbox).

**Câu đào sâu:**

- *How does a reporting team get data from all services?* → Stream changes into a separate analytics store via events or change data capture, instead of querying service databases directly.
  VI: Đẩy thay đổi vào một kho phân tích riêng qua event hoặc change data capture, thay vì truy vấn thẳng vào database của các service.
- *How do you keep a copy of another service's data up to date?* → Subscribe to its events and store only the fields you need, accepting that the copy may be slightly behind.
  VI: Đăng ký nhận event của service đó và chỉ lưu những field cần, chấp nhận bản sao có thể trễ một chút.
- *Is it ever acceptable to share a database?* → During a migration, or for a small modular monolith with schema per module. Make it temporary and enforce boundaries in code.
  VI: Trong lúc chuyển đổi hệ thống, hoặc với modular monolith nhỏ có schema riêng cho mỗi module. Coi đó là tạm thời và ép ranh giới bằng code.

### Bounded context và ubiquitous language

**Q:** What is a bounded context in DDD?

**Trả lời:** Bounded context là một ranh giới trong đó mỗi khái niệm có một nghĩa duy nhất và rõ ràng. Cùng chữ "sản phẩm": với catalog là mô tả, ảnh, giá niêm yết; với kho là mã hàng, vị trí, số lượng; với giao hàng là kích thước và cân nặng. Ép tất cả vào một class `Product` khổng lồ khiến mọi đội dẫm chân nhau. Mỗi context có mô hình riêng và ngôn ngữ chung (ubiquitous language) giữa dev và người làm nghiệp vụ; các context nói chuyện qua API hoặc event với phép chuyển đổi rõ ràng.

*"A bounded context is a boundary inside which every term has one clear meaning. Take the word "product": for the catalog it's a description, images and list price; for the warehouse it's a SKU, a location and a quantity; for shipping it's dimensions and weight. Forcing all of that into one giant Product class makes every team step on each other. Each context has its own model and a shared language between developers and business people, and contexts talk through APIs or events with explicit translation."*

Cần nhớ: bounded context là ứng viên tự nhiên cho ranh giới module hoặc service. Context map mô tả quan hệ giữa chúng: ai phụ thuộc ai, ai chuyển đổi.

**Câu đào sâu:**

- *How do you discover bounded contexts?* → Talk to domain experts, run an event storming session, and look for where the language changes or the same word means different things.
  VI: Nói chuyện với chuyên gia nghiệp vụ, tổ chức buổi event storming, và tìm chỗ ngôn ngữ thay đổi hoặc cùng một chữ mang nghĩa khác nhau.
- *What is ubiquitous language in practice?* → Class, method and event names in the code match the words the business uses, like `reserveStock` and `OrderShipped`, so conversations and code stay aligned.
  VI: Tên class, method và event trong code khớp với từ người làm nghiệp vụ dùng, như `reserveStock` và `OrderShipped`, để cuộc trò chuyện và code luôn khớp nhau.
- *Is DDD worth it for a simple CRUD app?* → Mostly no. Use the strategic ideas, boundaries and language, everywhere, but save tactical patterns like aggregates for complex domains.
  VI: Phần lớn là không. Dùng các ý tưởng chiến lược, ranh giới và ngôn ngữ, ở mọi nơi, nhưng để dành các mẫu chiến thuật như aggregate cho nghiệp vụ phức tạp.

### Aggregate, entity và value object

**Q:** Explain aggregate, entity and value object.

**Trả lời:** Entity có danh tính riêng và sống qua thời gian, như `Order` có id; hai đơn cùng nội dung vẫn là hai đơn. Value object được định nghĩa bằng giá trị và nên bất biến, như `Money(100, VND)` hay `Address`; hai cái cùng giá trị là như nhau. Aggregate là một cụm entity và value object được bảo vệ bởi một gốc (aggregate root), ví dụ `Order` chứa các `OrderLine`. Mọi thay đổi đi qua gốc để giữ bất biến nghiệp vụ, như "tổng tiền bằng tổng các dòng" hay "đơn đã giao thì không thêm dòng". Một transaction chỉ sửa một aggregate; aggregate khác tham chiếu bằng id.

*"An entity has its own identity and lives over time, like an Order with an id; two orders with the same content are still two orders. A value object is defined by its values and should be immutable, like Money or Address; two with the same values are equal. An aggregate is a cluster of entities and value objects guarded by a root, for example an Order containing its OrderLines. All changes go through the root to protect business invariants, like the total equals the sum of the lines, or a shipped order can't get new lines. One transaction changes one aggregate, and other aggregates are referenced by id."*

```java
public class Order {                       // aggregate root
    private final OrderId id;
    private final List<OrderLine> lines = new ArrayList<>();
    private OrderStatus status = OrderStatus.DRAFT;

    public void addLine(Sku sku, int qty, Money price) {
        if (status != OrderStatus.DRAFT) throw new IllegalStateException("Order is locked");
        lines.add(new OrderLine(sku, qty, price));      // bất biến được giữ ở đây
    }
    public Money total() { return lines.stream().map(OrderLine::subtotal).reduce(Money.ZERO, Money::plus); }
}
public record Money(BigDecimal amount, Currency currency) { }   // value object
```

Cần nhớ: aggregate nhỏ thì ít tranh chấp khoá. Đừng gộp `Customer` và mọi `Order` của họ vào một aggregate.

**Câu đào sâu:**

- *Why reference other aggregates by id instead of object?* → It keeps transactions and loading small, avoids accidental changes across aggregates, and lets them live in different services later.
  VI: Nó giữ transaction và việc nạp dữ liệu nhỏ gọn, tránh vô tình sửa qua nhiều aggregate, và cho phép chúng nằm ở các service khác nhau sau này.
- *How do you keep consistency between two aggregates?* → Eventually: the first publishes a domain event, and a handler updates the second in its own transaction.
  VI: Theo kiểu nhất quán sau cùng: aggregate thứ nhất phát domain event, và một handler cập nhật aggregate thứ hai trong transaction riêng của nó.
- *What is an anemic domain model?* → Entities with only getters and setters while all rules sit in services. It works for CRUD, but invariants get scattered and duplicated.
  VI: Entity chỉ có getter và setter còn mọi quy tắc nằm ở service. Với CRUD thì ổn, nhưng các bất biến bị rải rác và lặp lại.

### Hexagonal architecture trong Spring

**Q:** What is hexagonal architecture, and how would you apply it in Spring Boot?

**Trả lời:** Hexagonal (ports and adapters) đặt nghiệp vụ ở trung tâm và không phụ thuộc framework, database hay giao thức. Nghiệp vụ định nghĩa các port: port vào là use case mà bên ngoài gọi (`PlaceOrderUseCase`), port ra là thứ nghiệp vụ cần (`OrderRepository`, `PaymentGateway`). Adapter nằm ở rìa: controller REST và consumer message gọi port vào; adapter JPA, HTTP client cài port ra. Phụ thuộc luôn hướng vào trong. Lợi ích là test nghiệp vụ không cần Spring hay database, và đổi công nghệ chỉ cần thay adapter.

*"Hexagonal architecture, or ports and adapters, puts the business logic at the centre with no dependency on frameworks, databases or protocols. The core defines ports: inbound ports are the use cases the outside calls, like PlaceOrderUseCase; outbound ports are what the core needs, like OrderRepository or PaymentGateway. Adapters sit at the edge: REST controllers and message consumers call inbound ports; JPA and HTTP-client adapters implement outbound ports. Dependencies always point inwards. The benefit is that business logic is tested without Spring or a database, and switching technology means replacing an adapter."*

```text
order/
  domain/        Order, OrderLine, Money           (không import Spring, JPA)
  application/   PlaceOrderUseCase, PlaceOrderService
                 port/out/ OrderRepository, PaymentGateway
  adapter/in/    OrderController, OrderEventsListener
  adapter/out/   JpaOrderRepository, HttpPaymentGateway
```

Cần nhớ: dùng ArchUnit để kiểm tra package `domain` không phụ thuộc `adapter` hay Spring. Không cần tạo port cho mọi thứ; chỉ cho ranh giới thật.

**Câu đào sâu:**

- *Do you keep JPA annotations on domain classes?* → It's a trade-off. Separate JPA entities keep the domain pure but need mapping; annotating the domain is pragmatic for simpler cases. Choose consciously and stay consistent.
  VI: Đó là đánh đổi. Tách entity JPA riêng giữ domain thuần nhưng phải map qua lại; gắn annotation lên domain thì thực dụng với trường hợp đơn giản. Hãy chọn có chủ đích và nhất quán.
- *How is it different from clean or onion architecture?* → They share the same core idea: dependencies point inwards towards the domain. They differ mostly in naming and the number of rings.
  VI: Chúng cùng ý tưởng cốt lõi: phụ thuộc hướng vào domain. Khác nhau chủ yếu ở cách đặt tên và số vòng.
- *How does it help testing?* → Use cases are tested with in-memory fakes for the outbound ports, in milliseconds; adapters get focused integration tests with Testcontainers or WireMock.
  VI: Use case được test với bản giả trong bộ nhớ cho các port ra, chạy trong mili giây; adapter có integration test riêng với Testcontainers hoặc WireMock.

### Layered hay hexagonal

**Q:** Layered architecture or hexagonal: which do you choose?

**Trả lời:** Layered (controller → service → repository) đơn giản, ai cũng hiểu, hợp với ứng dụng CRUD và đội cần đi nhanh. Nhược điểm là nghiệp vụ dễ phụ thuộc vào tầng dữ liệu, entity JPA rò lên tận API, và logic bị rải ra service. Hexagonal tốn thêm interface và mapping, nhưng đáng giá khi nghiệp vụ phức tạp, sống lâu, có nhiều cửa vào (REST, message, batch) hoặc nhiều hệ thống ngoài. Tôi chọn theo độ phức tạp của từng module: module CRUD giữ layered, module lõi nhiều quy tắc dùng hexagonal.

*"Layered architecture, controller to service to repository, is simple, familiar and fine for CRUD apps and teams that need speed. Its weakness is that business logic tends to depend on the data layer, JPA entities leak up to the API, and rules spread across services. Hexagonal costs extra interfaces and mapping, but pays off when the domain is complex and long-lived, with several entry points like REST, messaging and batch, or many external systems. I choose per module: CRUD modules stay layered, rule-heavy core modules go hexagonal."*

| | Layered | Hexagonal |
| --- | --- | --- |
| Phụ thuộc | Trên xuống, nghiệp vụ phụ thuộc dữ liệu | Hướng vào domain |
| Chi phí ban đầu | Thấp | Thêm port và mapping |
| Test nghiệp vụ | Thường cần mock repository hoặc DB | Fake đơn giản, không cần Spring |
| Hợp với | CRUD, ứng dụng nhỏ | Nghiệp vụ phức tạp, nhiều tích hợp |

Cần nhớ: câu trả lời tốt là "tuỳ module" kèm tiêu chí, không phải tôn sùng một kiểu.

**Câu đào sâu:**

- *What's the minimum you'd always do, even in a layered app?* → Don't expose JPA entities in the API; use DTOs. Keep business rules in the service or domain, not in controllers.
  VI: Không trả entity JPA ra API mà dùng DTO. Giữ quy tắc nghiệp vụ ở service hoặc domain, không đặt trong controller.
- *How do you migrate a layered module to hexagonal?* → Gradually: extract interfaces for outbound dependencies, move rules into domain objects, then reorganise packages, with tests protecting each step.
  VI: Từng bước: tách interface cho các phụ thuộc ra ngoài, chuyển quy tắc vào domain object, rồi sắp xếp lại package, có test bảo vệ mỗi bước.
- *Isn't hexagonal over-engineering?* → For a CRUD service, yes. Architecture should match complexity; add the indirection where it buys testability or replaceability.
  VI: Với service CRUD thì đúng vậy. Kiến trúc nên tương xứng với độ phức tạp; chỉ thêm lớp trung gian ở nơi nó mang lại khả năng test hoặc thay thế.

### Event và command khác gì nhau

**Q:** What's the difference between an event and a command?

**Trả lời:** Command là yêu cầu làm một việc, gửi tới một người nhận cụ thể, và có thể bị từ chối: `ReserveStock`, đặt tên ở thể mệnh lệnh. Event là thông báo một việc đã xảy ra, không thể từ chối, và bên phát không biết hay quan tâm ai nghe: `OrderPlaced`, đặt tên ở thì quá khứ. Command tạo phụ thuộc: bên gửi biết bên nhận và cần kết quả. Event đảo ngược phụ thuộc: thêm người nghe mới mà không sửa bên phát. Chọn sai thì có hệ thống "event" thực chất là gọi lệnh trá hình, bên phát chờ kết quả từ một người nghe cụ thể.

*"A command is a request to do something, sent to one specific receiver, and it can be rejected: ReserveStock, named in the imperative. An event is a notification that something happened; it can't be rejected, and the publisher neither knows nor cares who listens: OrderPlaced, in the past tense. A command creates a dependency: the sender knows the receiver and needs the outcome. An event inverts it: new listeners are added without touching the publisher. Getting it wrong produces "events" that are really disguised commands, where the publisher waits for a result from one particular listener."*

| | Command | Event |
| --- | --- | --- |
| Ý nghĩa | Hãy làm việc này | Việc này đã xảy ra |
| Tên | Mệnh lệnh: `ReserveStock` | Quá khứ: `StockReserved` |
| Người nhận | Đúng một | Không hoặc nhiều |
| Từ chối được | Có | Không (đã xảy ra) |
| Kết nối | Bên gửi biết bên nhận | Bên phát không biết ai nghe |

Cần nhớ: event nên mang đủ dữ liệu để người nghe không phải gọi ngược lại, nhưng không phải toàn bộ entity.

**Câu đào sâu:**

- *Event notification vs event-carried state transfer?* → A notification carries just ids, so listeners call back for details; state transfer carries the data they need, which removes the callback but makes the event a bigger contract.
  VI: Event thông báo chỉ mang id nên người nghe phải gọi lại để lấy chi tiết; event mang trạng thái chứa dữ liệu họ cần, bỏ được lời gọi lại nhưng khiến event thành hợp đồng lớn hơn.
- *Can a command be sent through a queue?* → Yes. A command can be asynchronous; what makes it a command is that it targets one receiver that's expected to act on it.
  VI: Được. Command có thể bất đồng bộ; điều làm nó là command là nó nhắm tới một người nhận được kỳ vọng sẽ thực hiện.
- *What's a domain event versus an integration event?* → A domain event is internal to a bounded context; an integration event is the published, versioned contract for other contexts. Translate between them rather than leaking internals.
  VI: Domain event là nội bộ trong một bounded context; integration event là hợp đồng công khai có version cho các context khác. Hãy chuyển đổi giữa hai loại thay vì để lộ chi tiết nội bộ.

### Choreography hay orchestration

**Q:** Choreography or orchestration for a multi-step business process?

**Trả lời:** Choreography: mỗi service nghe event và tự phản ứng, không có ai điều phối trung tâm. Ít phụ thuộc, dễ thêm bước, hợp với luồng ngắn. Nhưng khi có năm sáu bước, không ai nhìn thấy toàn bộ luồng, khó trả lời "đơn này đang ở đâu" và khó xử lý bù trừ. Orchestration: một orchestrator gửi command cho từng bước và giữ trạng thái của cả quy trình, nên luồng rõ ràng, dễ theo dõi, dễ xử lý lỗi, đổi lại orchestrator biết về mọi service. Tôi dùng choreography cho luồng đơn giản và orchestration cho quy trình dài, nhiều bước bù trừ. Chi tiết về saga có ở thẻ [Saga và Outbox](#/learn/saga-va-outbox).

*"With choreography, each service listens to events and reacts on its own, with no central coordinator. It's loosely coupled and easy to extend, good for short flows. But with five or six steps, nobody sees the whole flow, it's hard to answer where an order is, and compensation gets messy. With orchestration, an orchestrator sends commands to each step and keeps the state of the whole process, so the flow is explicit, observable and easier to recover, at the cost of the orchestrator knowing every service. I use choreography for simple flows and orchestration for long processes with compensations."*

| | Choreography | Orchestration |
| --- | --- | --- |
| Điều phối | Phân tán, theo event | Trung tâm, theo command |
| Nhìn toàn luồng | Khó | Dễ (trạng thái ở một chỗ) |
| Kết nối | Lỏng | Orchestrator biết mọi bước |
| Hợp với | 2–3 bước | Nhiều bước, có bù trừ |

Cần nhớ: dù chọn kiểu nào, mỗi bước phải idempotent và có bước bù trừ khi thất bại.

**Câu đào sâu:**

- *How do you see the state of a choreographed flow?* → Correlate events by a business id with tracing, or build a read model that listens to all the events and shows each order's progress.
  VI: Liên kết các event theo một id nghiệp vụ bằng tracing, hoặc dựng một read model nghe mọi event và hiển thị tiến trình của từng đơn.
- *What tools help with orchestration?* → A state machine stored in your own database works for simple cases; workflow engines such as Temporal or Camunda handle timers, retries and history for complex ones.
  VI: Một state machine lưu trong database của mình là đủ cho trường hợp đơn giản; workflow engine như Temporal hay Camunda xử lý hẹn giờ, retry và lịch sử cho trường hợp phức tạp.
- *What is a cyclic event dependency?* → Service A reacts to B's event and B reacts to A's, so a change can loop. It's a sign the boundary or the flow needs an explicit coordinator.
  VI: Service A phản ứng với event của B và B phản ứng với event của A, nên một thay đổi có thể lặp vòng. Đó là dấu hiệu ranh giới hoặc luồng cần một bên điều phối rõ ràng.

### Thay đổi schema của event

**Q:** How do you change the format of an event without breaking consumers?

**Trả lời:** Event là hợp đồng công khai, và consumer có thể deploy chậm hơn producer, thậm chí phát lại event cũ từ nhiều tháng trước. Quy tắc là chỉ thay đổi tương thích: thêm field mới có giá trị mặc định thì được; xoá, đổi tên hay đổi kiểu field thì không. Consumer phải bỏ qua field lạ. Khi buộc phải thay đổi phá vỡ, tôi tạo phiên bản mới (`OrderPlaced.v2` hoặc topic mới), phát song song cả hai trong thời gian chuyển, rồi dừng bản cũ khi mọi consumer đã chuyển. Schema registry với kiểm tra tương thích giúp chặn thay đổi sai ngay từ CI.

*"An event is a public contract, and consumers may deploy later than the producer, or even replay events from months ago. The rule is to make only compatible changes: adding an optional field with a default is fine; removing, renaming or changing a field's type is not. Consumers must ignore unknown fields. When a breaking change is unavoidable, I create a new version, OrderPlaced v2 or a new topic, publish both during the transition, and stop the old one once every consumer has moved. A schema registry with compatibility checks stops bad changes in CI."*

| Thay đổi | An toàn? |
| --- | --- |
| Thêm field tuỳ chọn có mặc định | Có |
| Thêm giá trị mới vào enum | Cẩn thận: consumer cũ phải xử lý giá trị lạ |
| Đổi tên hoặc xoá field | Không, cần phiên bản mới |
| Đổi kiểu field (`int` → `string`) | Không, cần phiên bản mới |

Cần nhớ: luôn có `eventId`, `eventType`, `version` và `occurredAt` trong mỗi event.

**Câu đào sâu:**

- *Backward vs forward compatibility?* → Backward: new consumers can read old events. Forward: old consumers can read new events. For events you usually want both, called full compatibility.
  VI: Tương thích ngược: consumer mới đọc được event cũ. Tương thích xuôi: consumer cũ đọc được event mới. Với event thường cần cả hai, gọi là tương thích đầy đủ.
- *How do you make a Jackson consumer tolerant?* → Disable FAIL_ON_UNKNOWN_PROPERTIES and give new fields defaults, so older and newer payloads both deserialise.
  VI: Tắt FAIL_ON_UNKNOWN_PROPERTIES và đặt giá trị mặc định cho field mới, để cả payload cũ lẫn mới đều deserialize được.
- *Why is this harder with event sourcing?* → Old events are stored forever and replayed, so every version must remain readable, usually through upcasters that convert old versions to the current one.
  VI: Event cũ được lưu mãi và phát lại, nên mọi phiên bản phải đọc được, thường nhờ upcaster chuyển phiên bản cũ thành phiên bản hiện tại.

### Eventual consistency ở UI và API

**Q:** How do you handle eventual consistency in the user interface and API?

**Trả lời:** Khi dữ liệu đi qua event, sẽ có vài giây mà các phần của hệ thống chưa thống nhất: đơn vừa đặt chưa hiện trong lịch sử, tồn kho trên trang chưa cập nhật. Tôi thiết kế để người dùng không bị bối rối: API trả `202 Accepted` kèm id và trạng thái "đang xử lý"; giao diện hiển thị ngay kết quả từ response (đọc chính thứ mình vừa ghi) thay vì đọc lại từ read model; trạng thái cuối được đẩy qua WebSocket hoặc polling. Với dữ liệu phải chính xác tuyệt đối như số dư, tôi đọc từ nguồn chính chứ không từ bản sao.

*"When data flows through events, there are a few seconds where parts of the system disagree: a new order isn't in the history yet, or the stock on a page is stale. I design so users aren't confused: the API returns 202 Accepted with an id and a pending status; the UI shows the result from the response, reading its own write, instead of rereading the read model; and the final state is pushed by WebSocket or polling. For data that must be exact, like a balance, I read from the source of truth, not from a copy."*

Các kỹ thuật:

- `202 Accepted` + `Location: /orders/9` + trạng thái `PENDING`.
- Đọc chính thứ mình vừa ghi: trả kết quả trong response, hoặc đọc từ primary trong vài giây sau khi ghi.
- Hiển thị trạng thái trung gian rõ ràng: "Đang xác nhận thanh toán".
- Read model trả kèm version hoặc thời điểm cập nhật để client biết dữ liệu đã mới chưa.

Cần nhớ: nhất quán sau cùng là quyết định nghiệp vụ. Hỏi người làm nghiệp vụ "trễ bao lâu thì chấp nhận được" cho từng màn hình.

**Câu đào sâu:**

- *How long is "eventually"?* → Measure it: track the lag between write and read-model update, and alert when it exceeds what the business accepted, like five seconds.
  VI: Hãy đo nó: theo dõi độ trễ giữa lúc ghi và lúc read model cập nhật, và cảnh báo khi vượt mức nghiệp vụ chấp nhận, ví dụ năm giây.
- *A user double-clicks because nothing seems to happen. How do you protect the system?* → Disable the button on submit, show the pending state, and make the endpoint idempotent with an idempotency key.
  VI: Khoá nút khi gửi, hiển thị trạng thái đang xử lý, và làm endpoint idempotent bằng idempotency key.
- *Where is eventual consistency not acceptable?* → Where a stale read causes real harm: double spending a balance, overselling the last item, or permission changes. Use a single source with transactions or locks there.
  VI: Ở nơi đọc dữ liệu cũ gây hại thật: tiêu một số dư hai lần, bán quá món hàng cuối cùng, hoặc thay đổi quyền truy cập. Ở đó hãy dùng một nguồn duy nhất với transaction hoặc khoá.

### Khung trả lời câu system design

**Q:** How do you approach a system design interview question?

**Trả lời:** Tôi đi theo một khung cố định để không bỏ sót và để người phỏng vấn theo kịp. Một: làm rõ yêu cầu chức năng và phi chức năng (bao nhiêu người dùng, độ trễ, mức nhất quán, mức sẵn sàng). Hai: ước lượng con số (request mỗi giây, dung lượng, tỷ lệ đọc ghi). Ba: định nghĩa API chính. Bốn: mô hình dữ liệu và chọn database. Năm: vẽ thiết kế tổng quan. Sáu: đào sâu vào điểm nghẽn (cache, phân vùng, hàng đợi, xử lý lỗi). Bảy: nêu đánh đổi và những gì sẽ làm nếu có thêm thời gian. Tôi nói to suy nghĩ và hỏi lại ở mỗi bước.

*"I follow a fixed frame so I don't miss anything and the interviewer can follow. One, clarify functional and non-functional requirements: users, latency, consistency and availability. Two, estimate the numbers: requests per second, storage, read-to-write ratio. Three, define the main APIs. Four, the data model and choice of database. Five, a high-level design. Six, deep-dive into bottlenecks: caching, partitioning, queues and failure handling. Seven, state the trade-offs and what I'd do with more time. I think out loud and check in at each step."*

| Bước | Thời gian (45 phút) | Câu hỏi chính |
| --- | --- | --- |
| Yêu cầu | 5 phút | Làm gì? Cho bao nhiêu người? Ưu tiên gì? |
| Ước lượng | 3–5 phút | Bao nhiêu QPS, bao nhiêu dữ liệu? |
| API và dữ liệu | 5–10 phút | Endpoint nào? Lưu gì, ở đâu? |
| Thiết kế tổng quan | 10 phút | Các khối chính và luồng dữ liệu |
| Đào sâu | 10–15 phút | Điểm nghẽn, lỗi, scale |
| Đánh đổi | 3–5 phút | Đã chọn gì, bỏ gì, vì sao |

Cần nhớ: đừng nhảy vào vẽ ngay. Hai phút hỏi yêu cầu có thể đổi hẳn thiết kế.

**Câu đào sâu:**

- *How do you estimate QPS quickly?* → Daily active users times actions per user per day, divided by about 100,000 seconds, then multiply by 2 to 3 for the peak.
  VI: Số người dùng hoạt động mỗi ngày nhân số thao tác mỗi người mỗi ngày, chia cho khoảng 100.000 giây, rồi nhân 2 đến 3 cho giờ cao điểm.
- *What if the interviewer pushes on a part you don't know well?* → Say what you know, reason from first principles, state your assumptions, and be honest about the gap. Reasoning matters more than naming products.
  VI: Nói những gì mình biết, suy luận từ nguyên lý cơ bản, nêu rõ giả định, và thành thật về chỗ chưa biết. Cách suy luận quan trọng hơn việc kể tên sản phẩm.
- *Which non-functional requirements matter most?* → Usually availability, latency, consistency, durability and cost. Ask which one wins when they conflict.
  VI: Thường là độ sẵn sàng, độ trễ, tính nhất quán, độ bền dữ liệu và chi phí. Hãy hỏi cái nào được ưu tiên khi chúng mâu thuẫn.

### System design: hệ thống đặt hàng và thanh toán

**Q:** Design an order and checkout system for an online shop.

**Trả lời:** Yêu cầu chính: đặt hàng không bán vượt tồn, thanh toán không trừ tiền hai lần, đơn không bao giờ bị mất. Tôi chia thành các service đơn hàng, tồn kho, thanh toán, thông báo. Luồng: tạo đơn ở trạng thái chờ và giữ hàng bằng câu update nguyên tử có điều kiện; gọi cổng thanh toán với idempotency key; thanh toán thành công thì xác nhận đơn và trừ tồn thật; thất bại hoặc hết hạn thì nhả hàng giữ. Giữa các service dùng saga với outbox để event không bị mất. Phần đọc như lịch sử đơn và tìm kiếm tách ra read model. Điểm nghẽn là các mặt hàng hot, xử lý bằng hàng đợi hoặc trừ trước trong Redis.

*"The key requirements are: no overselling, never charging twice, and never losing an order. I split it into order, stock, payment and notification services. The flow: create the order as pending and reserve stock with a conditional atomic update; call the payment provider with an idempotency key; on success confirm the order and turn the reservation into a deduction; on failure or expiry release the reservation. Across services I use a saga with the outbox pattern so events aren't lost. Reads like order history and search go to read models. The bottleneck is hot items, handled with a queue or a Redis pre-decrement."*

```text
Client → API Gateway → Order service ──(outbox)──▶ queue ──▶ Stock service
                          │                                   (reserve / release)
                          └──▶ Payment service ──▶ cổng thanh toán (idempotency key)
                                     │
                                     └──(webhook + đối soát)──▶ cập nhật đơn
```

Cần nhớ: nêu rõ trạng thái của đơn (`PENDING → PAID → SHIPPED`, `PENDING → CANCELLED`) và điều gì xảy ra ở mỗi lỗi.

**Câu đào sâu:**

- *The payment webhook arrives before the order service finished saving. What happens?* → Store the webhook keyed by the payment reference and process it idempotently; if the order isn't found yet, retry later. Never depend on arrival order.
  VI: Lưu webhook theo mã thanh toán và xử lý idempotent; nếu chưa thấy đơn thì thử lại sau. Đừng bao giờ phụ thuộc vào thứ tự đến.
- *How do you handle a flash sale with 100,000 users for 1,000 items?* → Put a queue or token gate in front, pre-decrement stock in Redis atomically, reject quickly once it reaches zero, and write orders to the database asynchronously.
  VI: Đặt hàng đợi hoặc cổng cấp lượt phía trước, trừ tồn trước trong Redis một cách nguyên tử, từ chối nhanh khi về 0, và ghi đơn vào database bất đồng bộ.
- *Where do you need strong consistency here?* → Stock reservation and payment state. Order history, recommendations and notifications can be eventually consistent.
  VI: Ở bước giữ hàng và trạng thái thanh toán. Lịch sử đơn, gợi ý sản phẩm và thông báo có thể nhất quán sau cùng.

### System design: notification service

**Q:** Design a notification service that sends email, SMS and push.

**Trả lời:** Các service khác gửi yêu cầu thông báo vào hàng đợi chứ không gọi đồng bộ, để việc gửi chậm không làm chậm nghiệp vụ. Notification service đọc hàng đợi, kiểm tra tuỳ chọn của người dùng (kênh nào, giờ im lặng, đã huỷ đăng ký chưa), dựng nội dung từ template, rồi đẩy sang hàng đợi riêng cho từng kênh. Mỗi kênh có worker riêng gọi nhà cung cấp, có rate limit theo giới hạn của họ, retry với backoff, và DLQ. Mỗi thông báo có id để chống gửi trùng, và trạng thái được lưu để tra cứu. Ưu tiên tách hàng đợi: mã OTP không được nằm sau một triệu email khuyến mãi.

*"Other services put notification requests on a queue instead of calling synchronously, so slow sending never slows down the business flow. The notification service reads the queue, checks user preferences, which channels, quiet hours and unsubscribes, renders the template, and pushes to a separate queue per channel. Each channel has its own workers calling the provider, rate-limited to the provider's limits, with retries, backoff and a DLQ. Every notification has an id for deduplication, and its status is stored for lookup. Priorities get separate queues: an OTP code must never wait behind a million promotional emails."*

```text
Services ──▶ notifications queue ──▶ Notification service (preferences, template, dedup)
                                       ├──▶ email queue ──▶ email workers ──▶ provider
                                       ├──▶ sms queue (high priority) ──▶ sms workers
                                       └──▶ push queue ──▶ push workers
```

Cần nhớ: tách theo kênh và theo mức ưu tiên; idempotency để không gửi hai lần; tôn trọng tuỳ chọn và huỷ đăng ký của người dùng.

**Câu đào sâu:**

- *An email provider goes down. What happens?* → The circuit breaker opens, messages wait in the channel queue or fail over to a second provider, and nothing upstream is affected.
  VI: Circuit breaker mở, message chờ trong hàng đợi của kênh hoặc chuyển sang nhà cung cấp thứ hai, và các service phía trên không bị ảnh hưởng.
- *How do you avoid sending the same notification twice?* → Give each request a deterministic id from the business event, record sent ids with a unique constraint or a TTL key, and skip repeats.
  VI: Gán cho mỗi yêu cầu một id cố định suy ra từ event nghiệp vụ, lưu các id đã gửi với ràng buộc duy nhất hoặc key có TTL, và bỏ qua lần lặp.
- *How do you send a campaign to 5 million users?* → Batch it in a separate low-priority pipeline, throttle to provider limits, and spread it over time so transactional messages stay fast.
  VI: Chia lô trong một luồng riêng có ưu tiên thấp, điều tiết theo giới hạn nhà cung cấp, và trải theo thời gian để thông báo giao dịch vẫn nhanh.

### System design: URL shortener

**Q:** Design a URL shortener.

**Trả lời:** Yêu cầu: tạo link ngắn từ link dài, chuyển hướng thật nhanh, đọc nhiều hơn ghi rất nhiều (khoảng 100:1). Tạo mã bằng cách lấy một id tăng dần không trùng (từ dãy số hoặc từng khối id cấp cho mỗi instance) rồi mã hoá base62: 7 ký tự cho khoảng 3.500 tỷ mã. Lưu cặp mã → link trong một bảng key-value có index theo mã. Đường chuyển hướng là điểm nóng: đặt cache (Redis, CDN) trước database, vì phần lớn traffic dồn vào một số ít link. Trả `301` nếu muốn trình duyệt tự nhớ, `302` nếu cần đếm mọi lượt click. Thống kê click ghi bất đồng bộ qua hàng đợi để không làm chậm chuyển hướng.

*"Requirements: create a short link from a long one, redirect very fast, and reads far outnumber writes, about 100 to 1. To make the code, take a unique increasing id, from a sequence or blocks of ids handed to each instance, and encode it in base62: seven characters give about 3.5 trillion codes. Store code to URL in a key-value table indexed by code. The redirect is the hot path: put a cache, Redis or a CDN, in front of the database, because most traffic goes to a few links. Return 301 if browsers may cache it, 302 if you need to count every click. Click analytics are written asynchronously through a queue so they don't slow the redirect."*

| Quyết định | Lựa chọn | Lý do |
| --- | --- | --- |
| Tạo mã | id duy nhất + base62 | Không trùng, không cần kiểm tra lại |
| Lưu trữ | Key-value hoặc bảng có index theo mã | Tra cứu theo một khoá |
| Đọc | Cache + CDN | 100:1 đọc ghi, link nóng |
| Thống kê | Hàng đợi, ghi bất đồng bộ | Chuyển hướng không phải chờ |

Cần nhớ: mã sinh từ id tăng dần thì đoán được link kế tiếp; nếu cần riêng tư, xáo trộn id hoặc dùng mã ngẫu nhiên có kiểm tra trùng.

**Câu đào sâu:**

- *Why not hash the long URL and take the first 7 characters?* → Collisions: two URLs can share a prefix, so you must check and retry, and the same URL always gets the same code, which may not be wanted.
  VI: Vì trùng: hai link có thể cùng tiền tố, nên phải kiểm tra và thử lại, và cùng một link luôn ra cùng một mã, điều có thể không mong muốn.
- *How do you generate unique ids across many instances?* → Hand each instance a block of ids from a central counter, or use a Snowflake-style id of time, machine id and sequence.
  VI: Cấp cho mỗi instance một khối id từ bộ đếm trung tâm, hoặc dùng id kiểu Snowflake gồm thời gian, mã máy và số thứ tự.
- *How do you stop abuse like phishing links?* → Rate-limit creation per user or IP, check URLs against blocklists, and allow links to be disabled quickly.
  VI: Giới hạn tốc độ tạo link theo người dùng hoặc IP, kiểm tra link với danh sách chặn, và cho phép vô hiệu hoá link nhanh chóng.
