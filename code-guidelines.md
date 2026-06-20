1. Ревью на повторное использование кода
Перед принятием нового кода ищи в существующей кодовой базе готовые утилиты.
python# ❌ Написана новая логика склейки путей — а в проекте уже есть PathBuilder
def get_config_path(name):
    base = os.environ.get("APP_ROOT", ".")
    return os.path.join(base, "config", name + ".json")

# ✅ Используем существующий PathBuilder
def get_config_path(name):
    return PathBuilder.config(f"{name}.json")
typescript// ❌ Написан свой debounce — а в проекте уже есть lodash или utils/debounce.ts
function debounce(fn, ms) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), ms);
  };
}

// ✅ Используем существующую утилиту
import { debounce } from "@/utils/debounce";
Вопросы при ревью:

Не дублирует ли новая функция существующую утилиту по имени или поведению?
Можно ли заменить инлайн-логику вызовом существующего модуля?
Проверь соседние файлы и директорию shared/utils


2. Раздутые параметры
Функция обрастает параметрами с каждым новым требованием.
python# ❌ Каждое новое требование добавляет ещё один параметр
def create_user(name, email, role, team, active, avatar_url, timezone):
    ...

# ✅ Используем конфигурационный объект / dataclass
@dataclass
class CreateUserParams:
    name: str
    email: str
    role: Role = Role.MEMBER
    team: str | None = None
    active: bool = True
    avatar_url: str | None = None
    timezone: str = "UTC"

def create_user(params: CreateUserParams) -> User:
    ...
typescript// ❌ 6+ позиционных параметров
function renderWidget(
  title: string, width: number, height: number,
  theme: string, collapsible: boolean, icon: string
) { ... }

// ✅ Паттерн options object
interface WidgetOptions {
  title: string;
  width?: number;
  height?: number;
  theme?: "light" | "dark";
  collapsible?: boolean;
  icon?: string;
}
function renderWidget(options: WidgetOptions) { ... }
Вопросы при ревью:

Параметров ≥ 4? Рассмотри options object / dataclass
Новый параметр — булев флаг? Рассмотри enum или стратегию
Есть взаимоисключающие параметры вроде enable_x, disable_y?


3. Утечки абстракций
Внутренние детали реализации просачиваются наружу.
python# ❌ Возвращается внутренний ORM-объект — вызывающий вынужден знать о SQLAlchemy
def get_users():
    return session.query(User).filter(User.active == True).all()

# ✅ Возвращаем domain-объект, скрывая слой хранения
def get_active_users() -> list[UserDTO]:
    rows = user_repo.find_active()
    return [UserDTO.from_row(r) for r in rows]
typescript// ❌ Компонент получает сырую структуру ответа API
<UserCard user={apiResponse.data.results[0]} />

// ✅ Компонент получает domain-тип, адаптер занимается маппингом
interface UserSummary {
  displayName: string;
  avatarUrl: string;
}
<UserCard user={adaptUser(apiResponse)} />
Вопросы при ревью:

Возвращаемый тип раскрывает детали реализации (ORM, HTTP-клиент, формат файла)?
Компонент/функция зависит от структуры данных внешней системы?
Нарушаются ли существующие границы абстракции?


4. Строковая типизация
Сырые строки вместо констант и перечислений.
python# ❌ Magic strings разбросаны повсюду
if status == "active":
    ...
if role == "admin":
    ...

# ✅ Используем enum
class Status(StrEnum):
    ACTIVE = "active"
    SUSPENDED = "suspended"
    ARCHIVED = "archived"

if user.status == Status.ACTIVE:
    ...
typescript// ❌ Сырые строки для имён событий — опечатки не поймает компилятор
emitter.emit("userCreated", data);
emitter.on("usercreated", handler); // баг: опечатка

// ✅ Константы или branded type
const Events = {
  USER_CREATED: "userCreated",
  USER_SUSPENDED: "userSuspended",
} as const;
emitter.emit(Events.USER_CREATED, data);
Вопросы при ревью:

Строка используется вместо существующего enum / union type?
Имена событий, action types, значения статусов разбросаны по разным файлам?
Сравнение строк чувствительно к регистру, но регистр не проверяется?


5. Вложенные условные выражения
Цепочки тернарников и вложенные if/else.
python# ❌ Цепочка тернарников плохо читается
label = (
    "Admin" if role == "admin" else
    "Manager" if role == "manager" else
    "Viewer" if role == "viewer" else
    "Unknown"
)

# ✅ Таблица поиска или match
ROLE_LABELS = {
    "admin": "Admin",
    "manager": "Manager",
    "viewer": "Viewer",
}
label = ROLE_LABELS.get(role, "Unknown")
typescript// ❌ Вложенные тернарники
const bg = isHovered
  ? isSelected ? "blue" : "gray"
  : isSelected ? "navy" : "white";

// ✅ Таблица поиска (lookup map)
const bgMap: Record<string, string> = {
  "true-true": "blue",
  "true-false": "gray",
  "false-true": "navy",
  "false-false": "white",
};
const bg = bgMap[`${isHovered}-${isSelected}`];
python# ❌ Вложенные if на 3+ уровня
def process(order):
    if order is not None:
        if order.items:
            for item in order.items:
                if item.price > 0:
                    ...

# ✅ Ранний выход + guard clauses
def process(order):
    if not order or not order.items:
        return
    for item in order.items:
        if item.price <= 0:
            continue
        ...
Вопросы при ревью:

Тернарные выражения вложены на 2+ уровня?
Вложенность if/else превышает 3 уровня?
Можно ли заменить lookup table, ранним выходом или match?


6. Копипаст-варианты
Почти одинаковые блоки кода.
python# ❌ Две функции почти идентичны, отличается только название поля
def format_user(user):
    return f"{user.first_name} {user.last_name} ({user.email})"

def format_employee(emp):
    return f"{emp.first_name} {emp.last_name} ({emp.work_email})"

# ✅ Единая абстракция
def format_person(first: str, last: str, email: str) -> str:
    return f"{first} {last} ({email})"
typescript// ❌ Скопированный обработчик, изменён только URL
async function deletePost(id: string) {
  await fetch(`/api/posts/${id}`, { method: "DELETE" });
  router.push("/posts");
}
async function deleteComment(id: string) {
  await fetch(`/api/comments/${id}`, { method: "DELETE" });
  router.push("/comments");
}

// ✅ Параметризованная функция
async function deleteResource(resource: string, id: string) {
  await fetch(`/api/${resource}/${id}`, { method: "DELETE" });
  router.push(`/${resource}`);
}
Вопросы при ревью:

Есть ≥ 2 блока кода, различающихся только именами переменных / URL / строками?
Можно ли выделить параметризованную общую функцию?
Применим ли template method или strategy для устранения дублирования?


7. Холостые обновления
Обновление состояния без проверки на изменение.
typescript// ❌ Каждый poll тригерит обновление — даже если данные не изменились
useEffect(() => {
  const interval = setInterval(() => {
    fetch("/api/status").then(r => r.json()).then(setStatus);
  }, 5000);
  return () => clearInterval(interval);
}, []);

// ✅ Обновляем только при изменении значения
useEffect(() => {
  const interval = setInterval(() => {
    fetch("/api/status")
      .then(r => r.json())
      .then(data => {
        setStatus(prev => isEqual(prev, data) ? prev : data);
      });
  }, 5000);
  return () => clearInterval(interval);
}, []);
python# ❌ Каждая итерация пишет в БД — даже если значение не изменилось
for item in items:
    item.status = compute_status(item)
    session.commit()

# ✅ Пишем только при изменении
for item in items:
    new_status = compute_status(item)
    if item.status != new_status:
        item.status = new_status
        session.commit()
Вопросы при ревью:

Polling / интервалы / обработчики событий обновляют состояние безусловно?
Wrapper-функция сохраняет ссылку при отсутствии изменений?
Запись в БД проверяет факт изменения данных?


8. Состояние гонки TOCTOU
Time-of-Check-to-Time-of-Use (Проверка-до-Использования).
python# ❌ Сначала проверяем, потом работаем — файл может быть удалён/создан между этими шагами
if os.path.exists(path):
    with open(path) as f:
        data = f.read()

# ✅ Сразу работаем и обрабатываем исключение
try:
    with open(path) as f:
        data = f.read()
except FileNotFoundError:
    data = None
python# ❌ Проверка баланса → списание — две несвязанные операции, не атомарные
if account.balance >= amount:
    account.balance -= amount

# ✅ Атомарная операция или блокировка
with account.lock:
    if account.balance < amount:
        raise InsufficientFundsError()
    account.balance -= amount
typescript// ❌ Check-then-act небезопасен в асинхронной среде
if (!fileExists(path)) {
  await writeFile(path, content);
}

// ✅ Сразу пишем и перехватываем ошибку
try {
  await writeFile(path, content, { flag: "wx" });
} catch (e) {
  if (e.code === "EEXIST") { /* обрабатываем */ }
  else throw e;
}
Вопросы при ревью:

Паттерн if exists → operate можно заменить на try operate → catch?
Многошаговые изменения состояния выполняются внутри транзакции / блокировки?
В async-коде между проверкой и действием есть await?


9. Избыточно широкие операции
Чтение большего объёма данных, чем необходимо.
python# ❌ Читаем весь файл, чтобы взять первую строку
content = Path("log.txt").read_text()
first_line = content.split("\n")[0]

# ✅ Читаем только первую строку, не загружая весь файл
with open("log.txt") as f:
    first_line = f.readline()
typescript// ❌ Загружаем все записи, потом фильтруем
const allItems = await db.query("SELECT * FROM orders");
const pending = allItems.filter(o => o.status === "pending");

// ✅ Фильтрация на уровне базы данных
const pending = await db.query(
  "SELECT * FROM orders WHERE status = ?", ["pending"]
);
python# ❌ Читаем весь список ради одной записи
users = list(User.objects.all())
user = next(u for u in users if u.id == user_id)

# ✅ Точечный запрос
user = User.objects.get(id=user_id)
Вопросы при ревью:

Читается вся коллекция / файл ради маленького подмножества?
Можно ли перенести фильтрацию на уровень БД / хранилища?
API поддерживает параметры pagination / limit?


10. Избыточное состояние
Состояние, которое можно вычислить.
typescript// ❌ Хранятся одновременно fullName и firstName + lastName
interface User {
  firstName: string;
  lastName: string;
  fullName: string;  // избыточно
}

// ✅ fullName — вычисляемое значение
interface User {
  firstName: string;
  lastName: string;
}
const fullName = `${user.firstName} ${user.lastName}`;
python# ❌ Кэшированное значение может устареть при изменении источника
class Order:
    total: float
    item_count: int       # избыточно, если len(items) даёт то же самое
    items: list[Item]

# ✅ Вычисляем через property
class Order:
    items: list[Item]

    @property
    def total(self) -> float:
        return sum(item.price for item in self.items)

    @property
    def item_count(self) -> int:
        return len(self.items)
Вопросы при ревью:

Есть поля, вычислимые из других полей?
Для кэшированных значений предусмотрена инвалидация?
Можно ли заменить observer/effect прямым вызовом?

F2: No Output Arguments

Don't modify arguments as side effects. Return values instead.

# Bad - modifies argument
def append_footer(report: Report) -> None:
    report.append("\n---\nGenerated by System")

# Good - returns new value
def with_footer(report: Report) -> Report:
    return report + "\n---\nGenerated by System"

F3: No Flag Arguments

Boolean flags mean your function does at least two things.

# Bad - function does two different things
def render(is_test: bool):
    if is_test:
        render_test_page()
    else:
        render_production_page()

# Good - split into two functions
def render_test_page(): ...
def render_production_page(): ...

F4: Delete Dead Functions

If it's not called, delete it. No "just in case" code. Git preserves history.


Use Early Returns to Reduce Nesting

Always use early returns to handle error conditions and edge cases at the top of functions instead of wrapping logic in nested conditionals. Deeply nested code (more than 3 levels) increases cognitive load, obscures the happy path, and makes functions harder to read, review, and maintain. When guard clauses are placed first, the main logic stays at the top indentation level and reads linearly from top to bottom.
Incorrect

Validation checks are nested inside each other, pushing the core business logic deep into indentation. The happy path is buried at the innermost level, and error handling is scattered across multiple else branches at the bottom.

async function validateUser(userId: string, role: string): Promise<User> {
  if (userId) {
    const user = await db.users.findById(userId)
    if (user) {
      if (!user.isDeleted) {
        if (user.role === role) {
          if (user.emailVerified) {
            // happy path buried 5 levels deep
            return user
          } else {
            throw new Error('Email not verified')
          }
        } else {
          throw new Error('Insufficient role')
        }
      } else {
        throw new Error('User is deleted')
      }
    } else {
      throw new Error('User not found')
    }
  } else {
    throw new Error('User ID is required')
  }
}

Correct

Guard clauses handle each error condition with an early return at the top level. The happy path flows naturally at the end of the function with zero unnecessary nesting.

async function validateUser(userId: string, role: string): Promise<User> {
  if (!userId)
    throw new Error('User ID is required')

  const user = await db.users.findById(userId)
  if (!user)
    throw new Error('User not found')
  if (user.isDeleted)
    throw new Error('User is deleted')
  if (user.role !== role)
    throw new Error('Insufficient role')
  if (!user.emailVerified)
    throw new Error('Email not verified')

  return user
}

Typed Error Handling with Logging

Never silently swallow exceptions. Every catch block must use typed error handling and log the error before rethrowing or returning a failure result. Generic catch (e) blocks hide the root cause of failures, making production debugging nearly impossible. Use typed catch blocks that distinguish between expected domain errors and unexpected system failures. When error handling logic grows complex, extract it into smaller, reusable handler functions rather than duplicating catch logic across the codebase. Log the error with sufficient context (operation name, relevant IDs) before rethrowing so that the failure is traceable in logs even if the caller also catches it.
Incorrect

Errors are caught with an untyped generic block, silently swallowed or rethrown without logging. The caller has no trace of what failed or why.

async function processPayment(orderId: string, amount: number) {
  try {
    const result = await paymentGateway.charge(orderId, amount);
    await db.orders.update(orderId, { status: "paid" });
    return result;
  } catch (e) {
    // Silently swallowed — no logging, no typed handling
    return null;
  }
}

Correct

Errors are caught with typed checks, logged with context before rethrowing, and complex handling is extracted into a reusable function.

async function processPayment(orderId: string, amount: number) {
  try {
    const result = await paymentGateway.charge(orderId, amount);
    await db.orders.update(orderId, { status: "paid" });
    return result;
  } catch (error) {
    if (error instanceof PaymentDeclinedError) {
      logger.warn("Payment declined", { orderId, amount, reason: error.reason });
      throw new DomainError(`Payment declined for order ${orderId}`);
    }
    if (error instanceof NetworkError) {
      logger.error("Payment gateway unreachable", { orderId, amount, cause: error });
      throw new InfrastructureError("Payment service unavailable", { cause: error });
    }
    logger.error("Unexpected payment failure", { orderId, amount, error });
    throw error;
  }
}

Avoid Code Duplication — Function, Logic, Concept, and Pattern

    Do NOT duplicate functions, business logic, domain concepts, or behavioral patterns.
    Apply DRY (Hunt & Thomas): "Every piece of knowledge must have a single, unambiguous, authoritative representation within a system."
    Allways extract on the third occurrence (Fowler's Rule of Three).

Incorrect — Function Duplication

Identical bodies copy-pasted across modules.

// user-repository.ts
function findUserById(id: string): Promise<User | null> {
  return db.collection('users').findOne({ _id: id });
}

// product-repository.ts — identical body, different name
function findProductById(id: string): Promise<Product | null> {
  return db.collection('products').findOne({ _id: id });
}

Correct — Function Duplication

Extract a generic function; callers specify only what differs.

// repository.ts
function findById<T>(collection: string, id: string): Promise<T | null> {
  return db.collection(collection).findOne({ _id: id });
}

const findUserById = (id: string) => findById<User>('users', id);
const findProductById = (id: string) => findById<Product>('products', id);

Incorrect — Logic Duplication

Same business rule in three services with different variable names. More subtle than function duplication — code looks different but encodes the same decision. When thresholds change, missed sites silently drift.

// order-service.ts
function calculateOrderDiscount(order: Order): number {
  if (order.total > 500) return order.total * 0.1;
  if (order.total > 200) return order.total * 0.05;
  return 0;
}

// invoice-service.ts — same rule, different names and types
function getInvoiceDiscount(invoice: Invoice): number {
  if (invoice.amount > 500) return invoice.amount * 0.1;
  if (invoice.amount > 200) return invoice.amount * 0.05;
  return 0;
}

// report-service.ts — same thresholds embedded in a reduce
function getDiscountedRevenue(transactions: Transaction[]): number {
  return transactions.reduce((sum, t) => {
    const discount = t.amount > 500 ? 0.1 : t.amount > 200 ? 0.05 : 0;
    return sum + t.amount * (1 - discount);
  }, 0);
}

Correct — Logic Duplication

One domain function owns the rule. Changing thresholds happens in exactly one place.

// pricing.ts — single source of truth
function getDiscountRate(amount: number): number {
  if (amount > 500) return 0.1;
  if (amount > 200) return 0.05;
  return 0;
}

// order-service.ts
const discount = order.total * getDiscountRate(order.total);

// invoice-service.ts
const discount = invoice.amount * getDiscountRate(invoice.amount);

// report-service.ts
const revenue = transactions.reduce(
  (sum, t) => sum + t.amount * (1 - getDiscountRate(t.amount)), 0
);

Incorrect — Concept Duplication

The concept "active user" is scattered as ad-hoc conditions across modules. Most dangerous form — code differs so tools will not flag it, yet every instance must stay in sync. Missed sites become silent bugs.

// auth-middleware.ts
if (user.status === 'active' && !user.deletedAt && user.emailVerified) {
  allowAccess(user);
}

// notification-service.ts — subtly different expression
if (user.status === 'active' && user.deletedAt === null && user.emailVerified === true) {
  sendNotification(user);
}

// billing-service.ts — concept drift: forgot emailVerified
if (user.status === 'active' && !user.deletedAt) {
  chargeSubscription(user);
}

// analytics-service.ts — further drift: added own interpretation
if (user.status === 'active' && !user.deletedAt && user.lastLoginAt) {
  trackActiveUser(user);
}

Correct — Concept Duplication

Name the concept in a single predicate. When requirements change, update one function.

// user-status.ts — authoritative definition
function isActiveUser(user: User): boolean {
  return user.status === 'active' && !user.deletedAt && user.emailVerified;
}

// auth-middleware.ts
if (isActiveUser(user)) allowAccess(user);

// notification-service.ts
if (isActiveUser(user)) sendNotification(user);

// billing-service.ts — now correct
if (isActiveUser(user)) chargeSubscription(user);

// analytics-service.ts — shared definition + own criteria
if (isActiveUser(user) && user.lastLoginAt) trackActiveUser(user);

Incorrect — Pattern Duplication

Same fetch-validate-transform pattern repeated per API resource.

// user-api.ts
async function fetchUser(id: string): Promise<User> {
  const res = await fetch(`/api/users/${id}`);
  if (!res.ok) throw new ApiError(`Failed: ${res.status}`);
  return { ...(await res.json()), fetchedAt: new Date() };
}

// product-api.ts — same pattern, different resource
async function fetchProduct(id: string): Promise<Product> {
  const res = await fetch(`/api/products/${id}`);
  if (!res.ok) throw new ApiError(`Failed: ${res.status}`);
  return { ...(await res.json()), fetchedAt: new Date() };
}

Correct — Pattern Duplication

Extract the recurring pattern into a generic abstraction.

// api-client.ts
async function fetchResource<T>(resource: string, id: string): Promise<T> {
  const res = await fetch(`/api/${resource}/${id}`);
  if (!res.ok) throw new ApiError(`Failed: ${res.status}`);
  return { ...(await res.json()), fetchedAt: new Date() };
}

const user = await fetchResource<User>('users', id);
const product = await fetchResource<Product>('products', id);

Functional Core, Imperative Shell

Keep business logic in pure functions that take inputs and return outputs with no side effects. Push all side effects -- database calls, HTTP requests, logging, file I/O, and state mutations -- to an outer "imperative shell" that orchestrates the pure core. Pure functions are deterministic: given the same inputs they always produce the same outputs. This makes them trivially testable without mocks, easy to reason about, and safe to compose and parallelize. When side effects are mixed into calculation logic, tests become slow and brittle (requiring database stubs, log spies, HTTP interceptors), bugs hide behind non-deterministic execution, and refactoring becomes dangerous because any change might alter when and how I/O occurs. Separate what to compute from how to execute it.
Incorrect

Business calculation is tangled with logging, database reads, and persistence. Testing the pricing logic requires mocking the logger, database, and notification service.

async function applySubscriptionRenewal(
  customerId: string,
  logger: Logger,
  db: Database,
  mailer: Mailer
): Promise<void> {
  const customer = await db.customers.findById(customerId);
  const plan = await db.plans.findById(customer.planId);

  // Pure calculation mixed with side effects
  let price = plan.basePrice;
  if (customer.loyaltyYears >= 3) {
    price = price * 0.85;
    logger.info(`Applied 15% loyalty discount for ${customerId}`);
  }
  if (customer.referralCount >= 5) {
    price = price - 10;
    logger.info(`Applied $10 referral credit for ${customerId}`);
  }
  const tax = price * customer.taxRate;
  const total = price + tax;

  await db.invoices.create({ customerId, total, tax });
  await mailer.send(customer.email, `Your renewal total is $${total}`);
  logger.info(`Renewal processed: ${customerId}, total: ${total}`);
}

Correct

The pure core calculates the renewal price with no side effects. The imperative shell fetches data, calls the pure function, then performs all I/O. The core is testable with plain assertions and zero mocks.

// Pure core — deterministic, no side effects, trivially testable
interface RenewalInput {
  basePrice: number;
  loyaltyYears: number;
  referralCount: number;
  taxRate: number;
}

interface RenewalResult {
  price: number;
  tax: number;
  total: number;
  appliedDiscounts: string[];
}

function calculateRenewal(input: RenewalInput): RenewalResult {
  const discounts: string[] = [];
  let price = input.basePrice;

  if (input.loyaltyYears >= 3) {
    price = price * 0.85;
    discounts.push("loyalty_15pct");
  }
  if (input.referralCount >= 5) {
    price = price - 10;
    discounts.push("referral_credit_10");
  }

  const tax = price * input.taxRate;
  return { price, tax, total: price + tax, appliedDiscounts: discounts };
}

// Imperative shell — orchestrates I/O around the pure core
async function processRenewal(
  customerId: string,
  db: Database,
  mailer: Mailer,
  logger: Logger
): Promise<void> {
  const customer = await db.customers.findById(customerId);
  const plan = await db.plans.findById(customer.planId);

  const result = calculateRenewal({
    basePrice: plan.basePrice,
    loyaltyYears: customer.loyaltyYears,
    referralCount: customer.referralCount,
    taxRate: customer.taxRate,
  });

  await db.invoices.create({ customerId, total: result.total, tax: result.tax });
  await mailer.send(customer.email, `Your renewal total is $${result.total}`);
  logger.info("Renewal processed", { customerId, ...result });
}

Use Existing Libraries Instead of Custom Code

Always search for existing libraries, services, or third-party APIs before writing custom code:

    Check npm for existing libraries that solve the problem
    Evaluate existing services/SaaS solutions
    Consider third-party APIs for common functionality

Every line of custom code is a liability that requires maintenance, testing, and documentation. The Not Invented Here (NIH) syndrome leads to fragile, undertested reimplementations of solved problems.

Before writing any utility, helper, or infrastructure code, check npm for established packages that solve the problem. For example, use cockatiel instead of writing your own retry logic.

Custom code is only justified when:

    Specific business logic unique to the domain
    Performance-critical paths with special requirements
    When external dependencies would be overkill
    Security-sensitive code requiring full control
    When existing solutions don't meet requirements after thorough evaluation

Incorrect

Custom retry logic is implemented from scratch instead of using an established library. This hand-rolled solution lacks features like exponential backoff, jitter, circuit breaking, and proper error classification that battle-tested libraries provide.

// Custom retry utility - reinventing the wheel
async function retry<T>(
  fn: () => Promise<T>,
  maxRetries: number = 3,
  delay: number = 1000
): Promise<T> {
  let lastError: Error
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      return await fn()
    } catch (error) {
      lastError = error as Error
      await new Promise((resolve) => setTimeout(resolve, delay))
    }
  }
  throw lastError!
}

const data = await retry(() => fetchFromApi('/users'))

Anti-Pattern to Avoid: NIH (Not Invented Here) Syndrome:

    Don't build custom auth when Auth0/Supabase exists
    Don't write custom state management instead of using Redux/Zustand
    Don't create custom form validation instead of using established libraries

Correct

An established library handles retry logic with proven patterns for backoff, jitter, and circuit breaking out of the box.

import { retry, handleAll, ExponentialBackoff } from 'cockatiel'

const retryPolicy = retry(handleAll, {
  maxAttempts: 3,
  backoff: new ExponentialBackoff(),
})

const data = await retryPolicy.execute(() => fetchFromApi('/users'))

Enforce Separation of Concerns Between Layers

Do NOT mix business logic with UI components or place database queries directly in controllers. Each architectural layer must have a single responsibility: controllers handle HTTP concerns, services encapsulate business logic, and repositories manage data access. Violating these boundaries creates tightly coupled code that is difficult to test, refactor, and reason about. When business rules live inside controllers, they cannot be reused across different entry points (API, CLI, events) and changes to infrastructure leak into domain logic. Maintain clear boundaries between contexts by delegating work through well-defined interfaces rather than inlining cross-cutting concerns.
Critical principles

    Do NOT mix business logic with UI components
    Keep database queries out of controllers
    Maintain clear boundaries between contexts
    Ensure proper separation of responsibilities

Incorrect

The controller mixes HTTP handling, business logic, and database queries in a single function, making it impossible to reuse or test the business rules independently.

// OrderController.ts — everything in one place
import { db } from "../database";

export class OrderController {
  async createOrder(req: Request, res: Response) {
    const { items, customerId } = req.body;

    // Database query directly in controller
    const customer = await db.query("SELECT * FROM customers WHERE id = $1", [customerId]);
    if (!customer) {
      return res.status(404).json({ error: "Customer not found" });
    }

    // Business logic mixed into controller
    let total = 0;
    for (const item of items) {
      const product = await db.query("SELECT * FROM products WHERE id = $1", [item.productId]);
      total += product.price * item.quantity;
    }
    if (total > 10000) {
      total = total * 0.9; // 10% discount for large orders
    }

    // More database queries inline
    const order = await db.query(
      "INSERT INTO orders (customer_id, total) VALUES ($1, $2) RETURNING *",
      [customerId, total]
    );

    return res.status(201).json(order);
  }
}

Correct

The controller delegates to a service for business logic and a repository for data access. Each layer has a single responsibility and can be tested and reused independently.

// OrderController.ts — handles HTTP only
export class OrderController {
  constructor(private orderService: OrderService) {}

  async createOrder(req: Request, res: Response) {
    const { items, customerId } = req.body;
    const order = await this.orderService.createOrder(customerId, items);
    return res.status(201).json(order);
  }
}

// OrderService.ts — business logic only
export class OrderService {
  constructor(
    private customerRepo: CustomerRepository,
    private productRepo: ProductRepository,
    private orderRepo: OrderRepository
  ) {}

  async createOrder(customerId: string, items: OrderItem[]): Promise<Order> {
    const customer = await this.customerRepo.findById(customerId);
    if (!customer) {
      throw new NotFoundError("Customer not found");
    }

    const total = await this.calculateTotal(items);
    return this.orderRepo.create({ customerId, total });
  }

  private async calculateTotal(items: OrderItem[]): Promise<number> {
    let total = 0;
    for (const item of items) {
      const product = await this.productRepo.findById(item.productId);
      total += product.price * item.quantity;
    }
    return total > 10000 ? total * 0.9 : total;
  }
}

// OrderRepository.ts — data access only
export class OrderRepository {
  async create(data: CreateOrderData): Promise<Order> {
    return db.query(
      "INSERT INTO orders (customer_id, total) VALUES ($1, $2) RETURNING *",
      [data.customerId, data.total]
    );
  }
}

1. Vertical Slice Architecture
2. No wrappers
3. No comments
4. No backward-compatibility concerns unless explicitly
5. Update architecture memory
6. Update skills
7. No hardcode
8. Separation of concerns
9. Use patterns
10. No placeholders

Общий чеклист качества
#КритерийВопрос1Повторное использованиеПоиск по существующим утилитам выполнен, велосипед не изобретён?2Число параметровПараметров ≤ 3? При превышении — options object / dataclass?3Границы абстракцийВозвращаемый тип не раскрывает детали реализации (ORM, HTTP-клиент, формат файла)?4ТипобезопасностьНет magic strings вместо существующих enum / константы / union type?5Глубина условийТернарники вложены не глубже 1 уровня? if/else — не глубже 2 уровней?6DRYНет копипаст-вариантов (≥ 2 похожих блоков кода)?7Холостые обновленияPolling / интервалы / обработчики имеют защиту от холостых обновлений?8TOCTOUif exists → operate заменён на try operate → catch?9Точность доступа к даннымНет чтения всей коллекции / файла ради подмножества?10Избыточное состояниеНет сохранённых полей, вычислимых из других?