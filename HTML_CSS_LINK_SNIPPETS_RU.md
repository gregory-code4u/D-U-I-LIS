# Ссылки из HTML и CSS на правила

Эти комментарии дают человеку и совместимому AI-агенту ссылку на правила. Сами по себе они НЕ обеспечивают техническую блокировку редактирования.

## Вставка в index.html
Добавлять внутрь `<head>`:

```html
<!-- CODE GUARD: follow repository rules in /AGENTS.md and /SECURITY_MODEL_RU.md. Do not modify protected project files without explicit owner approval. -->
```

## Вставка в css/style.css
Добавлять в самое начало файла:

```css
/* CODE GUARD: project rules are defined in /AGENTS.md and /SECURITY_MODEL_RU.md. This notice is informational, not an access-control mechanism. */
```

Перед добавлением проверьте, нет ли уже аналогичных заголовков. Не вставляйте второй экземпляр.
