# stylist-svelte-mathml

## Согласование доменов — 2026-12-19

Первичные аудиты всех восьми доменов завершены. [Общий обзор design-system](../README.md) · [Backlog mathml](../../../.docs/backlog/mathml.md).

| Связь | Совместная проверка при исправлении |
| --- | --- |
| [html](../html/README.md): HtmlTextNode/HtmlAttributeValue, ContractStory и порядок слоёв | Сериализация текста/атрибутов, namespace при HTML round-trip, stories. HtmlMath предоставляет корень и Snippet, не универсальный HtmlNode |
| [theme](../theme/README.md): ComputeIntersectAll в 32 recipes и CSS provider | DSIAP, props, emitted font/size vars |
| [design-token](../design-token/README.md): TokenFontSize, story values, math font через theme | Все 12 ручных size-селекторов и fallback после изменения шкалы — MML-010 |

Приоритет — validator/serializer и регрессии MML-001–MML-004, затем размещение сущностей и синхронизация CSS. Исторические 54 passed от 2026-12-18 не закрывают defects. При обновлении README tests/compiler/browser/build/generation не запускались.

Первичный аудит: **2026-12-18**. [Замечания и критерии исправления](../../../.docs/backlog/mathml.md). Ниже сохранены описание и примеры использования; результаты проверки и реестр зависимостей добавлены отдельными разделами.

MathML — второй, наряду с SVG, «чужой» язык, встроенный в HTML. Домен даёт
типизированные Svelte-обёртки для всех элементов MathML Core и компоненты, которые
рисуют формулы из сериализуемого дерева. Формулы рендерит сам браузер: KaTeX,
MathJax и другой JS не нужны, разметка выводится уже при SSR.

Корень `<math>` принадлежит домену `html` (`HtmlMath`, точка встраивания, как
`<svg>`). Здесь лежит всё, что находится внутри него. Это отдельный встроенный
репозиторий в составе design-system, рядом с `svg`.

## Состав

| Кластер     | Сущности                                                                                                                                                                                                                     |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `const`     | `MATHML_ELEMENT`: реестр 29 элементов MathML Core с моделью содержимого и арностью. `MATHML_NAMESPACE`: URI пространства имён. `MATHML_FENCE`: пары скобок.                                                                  |
| `type`      | `MathmlTag`, `MathmlNode` (элемент или `HtmlTextNode`), `MathmlElementNode`, `MathmlFence`.                                                                                                                                  |
| `interface` | `SlotMathmlGlobal`: displaystyle, scriptlevel, mathcolor, mathbackground, mathsize. Recipe каждой обёртки с атрибутами своего элемента, `RecipeMathmlFormula`, `RecipeMathmlMatrix`, `RecipeMathmlNode`.                     |
| `function`  | `checkMathmlNode`: проверка дерева по моделям содержимого Core. `serializeMathmlMarkup`: дерево в строку `<math>`. `createMathmlTokenNode`: значение в `mn`/`mi`/`mo`. `createMathmlMatrixNode`: строки в матрицу в скобках. |
| `component` | 29 атомов `mathml-<тег>` (MathmlMi … MathmlMaction). Template `mathml-node`: рекурсивный рендер дерева. Molecule `mathml-formula`. Organism `mathml-matrix`.                                                                 |
| `test`      | Реестр против фиксированного списка тегов, проверка дерева, сериализация, рендер формулы и матрицы, рендер всех 32 историй в пространстве имён MathML.                                                                       |

```mermaid
flowchart LR
	data[Дерево MathmlNode] --> check[checkMathmlNode]
	data --> formula[MathmlFormula]
	rows[Строки матрицы] --> create[createMathmlMatrixNode] --> formula
	formula --> node[MathmlNode template] --> dom[MathML DOM]
	data --> serialize[serializeMathmlMarkup] --> markup[Строка math]
```

## Использование

Формула из данных: дерево сериализуемо, поэтому его можно хранить в БД, передавать
в конструктор и в контролы песочницы.

```svelte
<script lang="ts">
	import MathmlFormula from '$stylist/mathml/component/molecule/mathml-formula/index.svelte';
	import type { MathmlNode } from '$stylist/mathml/type/alias/mathml-node';

	const nodes: MathmlNode[] = [
		{
			kind: 'element',
			tag: 'msup',
			children: [
				{ kind: 'element', tag: 'mi', children: [{ kind: 'text', value: 'x' }] },
				{ kind: 'element', tag: 'mn', children: [{ kind: 'text', value: '2' }] }
			]
		}
	];
</script>

<MathmlFormula {nodes} display="block" alttext="x squared" />
```

Разметка руками: атомы вкладываются внутрь `<math>` или `HtmlMath`.

```svelte
<math display="block">
	<MathmlMfrac><MathmlMi>a</MathmlMi><MathmlMi>b</MathmlMi></MathmlMfrac>
</math>
```

Матрица: `<MathmlMatrix rows={[[1, 0], [0, 1]]} fence="brackets" />`.

## Правила

- Только MathML Core, то есть то, что рендерят Chromium, Firefox и Safari. `<none>`,
  `mfenced`, `menclose` и прочее из MathML 3 не поддерживаются: пустой скрипт — это
  пустой `<mrow>`, скобки — это `<mo fence>`.
- Булевы атрибуты (`fence`, `stretchy`, `accent`, `displaystyle` …) передаются как
  `boolean`, в DOM они попадают строками `"true"`/`"false"`.
- `MathmlFormula` в dev-режиме проверяет дерево через `checkMathmlNode` и пишет
  `console.warn`, если нарушена модель содержимого: например, у `mfrac` не два потомка.
- Шрифт: `var(--font-math, math)`. Тема выпускает `--font-math` из `TOKEN_FONT_FAMILY_MATH` (STIX Two Math, Latin Modern Math, Cambria Math, math); вне темы берётся системный математический шрифт.
- Размер: `size` у MathmlFormula/MathmlMatrix — шаг шкалы `--font-size-*` (атрибут `data-size`). Явный `size` — абсолютный шаг шкалы. Без `size` блочная формула — `1.5em` от размера текста вокруг, строчная наследует его, поэтому обе следуют настройке размера шрифта панели. Разметка атомов передаётся children внутрь MathmlFormula и получает тот же шрифт и размер.
- Обязателен `alttext` или окружающий текст: это текстовая альтернатива для
  вспомогательных технологий.

## Отложено

Ввод формул в записи LaTeX (LaTeX → MathmlNode) требует отдельного решения:
внешняя зависимость или собственный парсер.

## Граница репозитория и инвентаризация

`modules/design-system/mathml` — отдельный Git-подмодуль: путь `mathml` в родительском `modules/design-system/.gitmodules`, remote [stylist-svelte-mathml](https://github.com/Godmy/stylist-svelte-mathml). Родительский репозиторий — [stylist-svelte-design-system](https://github.com/Godmy/stylist-svelte-design-system), umbrella — [stylist-svelte](https://github.com/Godmy/stylist-svelte). Группировка репозиториев не добавляет уровня к адресу `$stylist/mathml/<cluster>/<joint>/<family>`.

Ревизии на момент анализа: mathml `ea85822762e4`, design-system `fbbc1d8b0918`, theme `96c8af6988fe`, umbrella `6c2a36811094`. Это локальные HEAD; публикация соответствующих версий не проверялась.

199 файлов: 77 производственных файлов, 62 файла историй, 6 тестовых файлов, 51 generated aggregator, README, LICENSE и файл `.git`.

| Кластер / joint      | Определения и назначение                                                                                                |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `const/record`       | 2: `mathml-element` — модели содержимого 29 тегов; `mathml-fence` — пять вариантов скобок                               |
| `const/value`        | 1: `mathml-namespace`                                                                                                   |
| `type/alias`         | 3: `mathml-tag`, `mathml-node`, `mathml-fence`                                                                          |
| `type/struct`        | 1: `mathml-element-node` — дерево элемента с attrs, id и children                                                       |
| `interface/slot`     | 1: `mathml-global`                                                                                                      |
| `interface/recipe`   | 32: 29 рецептов атомов, formula, matrix, node; композиция через `ComputeIntersectAll`                                   |
| `function/check`     | 1: `mathml-node`                                                                                                        |
| `function/create`    | 2: `mathml-token-node`, `mathml-matrix-node`                                                                            |
| `function/serialize` | 1: `mathml-markup`                                                                                                      |
| `component/atom`     | 29 обёрток; каждый атом имеет story contract и custom story render                                                      |
| `component/molecule` | `mathml-formula`: компонент, story contract и локальный `state.svelte.ts`                                               |
| `component/organism` | `mathml-matrix`: компонент и story contract                                                                             |
| `component/template` | `mathml-node`: компонент, story contract и custom story render                                                          |
| `test/unit`          | 4 набора: mathml-element, mathml-markup, mathml-node, style-layer; размещение двух наборов требует исправления, MML-005 |
| `test/render`        | 2 набора: mathml-formula, mathml-stories                                                                                |

Атомы используют `$props`, `$bindable` и Snippet-контент. Matrix получает узлы простым `$derived` через импортированную функцию. Formula вызывает локальную state-функцию, которая в dev-режиме проверяет `nodes`; переданный Snippet этим эффектом не проверяется. `MathmlNode` рекурсивно создаёт элементы, не обращаясь к реестру атомов.

## Реестр зависимостей от других репозиториев

Начиная с этого аудита, для следующих доменов фиксировать отдельно **владельца репозитория**, **прямые импорты**, **тип связи**, **CSS-контракт**, **тесты/истории** и **обратных потребителей**. Разные домены могут принадлежать одному репозиторию.

Владельцы установлены по корневому и вложенному `.gitmodules`, физическим путям и `modules.json`; логические aliases сопоставлены с `tsconfig.json` и механизмом `moduleSources`/`moduleAliases` в `scripts/prepare-module-sources.mjs`.

| Внешний домен  | Репозиторий-владелец                                                                                                                                               | Прямая зависимость mathml                                                                   | Вид и назначение                                                          | Места использования                                                                                     |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `theme`        | [stylist-svelte-theme](https://github.com/Godmy/stylist-svelte-theme), отдельный подмодуль `modules/design-system/theme`                                           | `$stylist/theme/type/compute/intersect-all`                                                 | Только типы: сборка DSIAP recipes; обязательная зависимость по ADR-005-01 | Все 32 `interface/recipe/*/index.ts`                                                                    |
| `html`         | [stylist-svelte-design-system](https://github.com/Godmy/stylist-svelte-design-system), `modules/design-system/html`; отдельного подмодуля html в `.gitmodules` нет | `$stylist/html/type/alias/html-attribute-value`; `$stylist/html/type/struct/html-text-node` | Только типы: значения атрибутов и текстовые листья общего дерева          | serializer, `type/struct/mathml-element-node`, `type/alias/mathml-node`; суммарно 4 import declarations |
| `html`         | Тот же design-system                                                                                                                                               | `$stylist/html/interface/contract/story`                                                    | Только типы для демонстраций и их теста                                   | Все 32 `index.story.ts`, `test/render/mathml-stories`                                                   |
| `html`         | Тот же design-system                                                                                                                                               | `$stylist/html/const/array/html-layer-order`                                                | Значение, только в тесте: канонический порядок CSS layers                 | `test/unit/style-layer/index.test.ts`                                                                   |
| `design-token` | Тот же design-system, `modules/design-system/design-token`; отдельного подмодуля design-token в `.gitmodules` нет                                                  | `$stylist/design-token/type/alias/font-size`                                                | Только типы: допустимые ключи размера формулы                             | `interface/recipe/mathml-formula`; matrix наследует через RecipeMathmlFormula                           |
| `design-token` | Тот же design-system                                                                                                                                               | `$stylist/design-token/const/object/font-size`                                              | Значение, только в stories: варианты size-контрола                        | Stories formula и matrix                                                                                |

В производственных исходниках нет прямых **value-imports из других доменов**. При этом типовые зависимости реальны для проверки и распространения деклараций: отсутствие runtime-import не делает репозиторий автономным.

### CSS и косвенные связи

| Контракт                                                            | Поставщик и цепочка                                                                                                                                            | Поведение без поставщика                                                                             |
| ------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `--font-math`                                                       | `theme/class/manager/theme-css` выпускает значение из `design-token/const/value/font-family-math`; это косвенная связь mathml → theme → design-token через CSS | Fallback `math`                                                                                      |
| `--font-size-{2-5,3,3-5,4,4-5,5,6,8,10,12,16,20}`                   | Тот же theme emitter выпускает шкалу `design-token/const/object/font-size`                                                                                     | Для каждого размера указан собственный rem fallback                                                  |
| `@layer html, typography, svg, mathml, layout, theme, localization` | Порядок сверяется с `html/const/array/html-layer-order`, но в CSS компонента записан вручную                                                                   | Объявление порядка работает самостоятельно; имена слоёв не означают импорты одноимённых репозиториев |
| Корень `<math>`                                                     | `html/component/atom/math` экспортирует HtmlMath; formula создаёт собственный `<math>`                                                                         | Зависимости от компонента HtmlMath у mathml нет                                                      |

Все **12** size-селекторов и их fallback-значения при аудите совпали с TOKEN_FONT_SIZE. Полный транзитивный граф остальных репозиториев не анализировался.

### Внешние пакеты и инфраструктура

| Зависимость                                                           | Область                                                                                                                             |
| --------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `svelte`, `svelte/elements`                                           | Snippet и HTMLAttributes в recipes; Svelte compiler/runtime для компонентов. В umbrella указан peer `svelte: ^5.0.0`, dev `^5.56.1` |
| `vitest`, `@testing-library/svelte`, `svelte`                         | Тесты; runtime `createRawSnippet` в render-тесте                                                                                    |
| Vite, Svelte plugin, jsdom, `src/test/setup.ts`                       | Общая конфигурация `vitest.config.ts` umbrella; также обеспечивает `import.meta.glob` и aliases                                     |
| `modules.json`, `tsconfig.json`, `scripts/prepare-module-sources.mjs` | Межрепозиторное разрешение адресов и общий процесс проверки/сборки                                                                  |

Собственного `package.json` у mathml нет; проверка выполняется Yarn-скриптами umbrella. KaTeX и MathJax не импортируются. Версии выше — декларации локального package.json, не результат проверки совместимости всех версий peer range.

### Обратные зависимости

Поиск импортов `$stylist/mathml/` и `stylist-svelte/mathml/` в `src` и `modules` вне самого mathml не обнаружил обычных статических потребителей. В `src/lib/index.ts` есть сгенерированные относительные re-exports из `modules/design-system/mathml`. Sandbox обнаруживает истории через общий механизм каталога; это инфраструктурное обнаружение, а не прямой импорт mathml-компонента.

Наличие HtmlMath само по себе не образует обратную зависимость html → mathml. Внешние приложения, npm-потребители и динамически собранные адреса этим поиском не покрыты. Прямого межрепозиторного цикла в проверенных импортах не обнаружено.

```mermaid
flowchart LR
    M[mathml] -->|типы recipes| T[repo theme]
    M -->|типы дерева и stories| H[html в repo design-system]
    M -->|тип size и значения stories| D[design-token в repo design-system]
    T -. CSS font и size .-> M
    T -->|значения токенов| D
    U[umbrella: aliases, тесты, package] -->|сборка и generated exports| M
```

## Границы текущих контрактов

Реестр содержит 29 внутренних тегов и согласуется с перечнем элементов [MathML Core](https://www.w3.org/TR/mathml-core/#elements-and-attributes) без `<math>`. Однако `checkMathmlNode` — локальная проверка части моделей содержимого, а не полный валидатор входного JSON или спецификации. Найденные дефекты перечислены в backlog.

XML-аннотации допускают смешанную разметку в [MathML Core, Semantics and Presentation](https://www.w3.org/TR/mathml-core/#semantics-and-presentation). Текущий сериализуемый MathmlElementNode ограничен MathmlTag и не имеет поля namespace: произвольные HTML/SVG/XML-поддеревья таким деревом не выражаются. Для переданного Snippet действует отдельный путь рендера; заявлять полную поддержку foreign markup по прохождению нынешних историй нельзя.

Serializer экранирует текст и значения атрибутов, но не выполняет предварительную проверку дерева и имён атрибутов. `id` узла используется DOM-renderer как `data-mathml-node`, а при сериализации строки сейчас теряется. Выбор политики сохранения id и namespace вынесен в backlog.

## Чек-лист аудита

Отметка означает проведённую проверку с фиксацией замечаний, а не отсутствие проблем.

- [x] Установить Git-границу, владельца, ревизию и логические адреса.
- [x] Описать сущности, истории, тесты и потоки данных.
- [x] Проверить глубину адресов: лишних уровней под семействами не обнаружено.
- [x] Проверить классификацию, объявления и направление сборки — MML-005–MML-008.
- [x] Найти прямые междоменные зависимости и сопоставить их репозиториям.
- [x] Разделить type-imports, value-imports production, stories и тестов.
- [x] Зафиксировать CSS-контракты, известную цепочку поставщика и fallback.
- [x] Найти обратные статические потребители и проверить наличие прямого цикла.
- [x] Проверить `$props`, Snippet, bindable и state-контракт.
- [x] Проверить наличие story contract каждого компонента: 32 из 32.
- [x] Проверить serializer, validator и граничные примеры — MML-001–MML-004.
- [x] Запустить тесты домена, компиляцию Svelte и сверку CSS-шкалы.
- [x] Обновить README и отдельную таблицу замечаний.
- [ ] Исправить замечания и добавить регрессионные тесты.
- [ ] При изменении адресов обновить потребителей и штатной генерацией агрегаторы.
- [ ] Проверить браузерную раскладку, accessibility и SSR/hydration; выполнить общие проверки и проверить публикуемый пакет.

## Результаты проверки

2026-12-18: `yarn test:unit modules/design-system/mathml/test` — **6 файлов, 54 теста пройдены**. Название umbrella-скрипта test:unit не меняет факта, что по этому фильтру выполнены также render-тесты.

Все 62 Svelte-файла (32 компонента и 30 custom story renders) отдельно скомпилированы через Svelte compiler с `generate: 'server'`: ошибок и предупреждений нет. Это проверка компиляции, без проверки поведения SSR/hydration. Одноразовые вызовы исходных функций воспроизвели ошибки с prototype-именами, ключами атрибутов и повторным xmlns; jsdom подтвердил появление двух атрибутов из одного ключа.

В рамках аудита изменена только документация; исходники, тесты и generated exports не менялись. Общие lint/tsc/build, проверка standalone-клона, реальных браузеров и публикация не выполнялись.
