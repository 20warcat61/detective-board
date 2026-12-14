# Детективная доска — расширение для Owlbear Rodeo

## Как опубликовать (бесплатно, GitHub Pages)

В конце у вас будет постоянная ссылка вида:

```
https://ВАШ-ЛОГИН.github.io/detective-board/manifest.json
```

Что нужно знать заранее:

- Репозиторий должен быть **публичным** (Public): на бесплатном тарифе GitHub Pages работает только так. Код увидит любой желающий, поэтому не кладите туда пароли и личное.
- Собирать проект самому не нужно, это делает GitHub по файлу `.github/workflows/deploy.yml`.

### Шаг 1. Загрузите проект на GitHub

1. Зарегистрируйтесь на <https://github.com>.
2. Установите программу **GitHub Desktop** (<https://desktop.github.com>) и войдите в свой аккаунт. С ней не потеряются скрытые папки и не загрузится лишнее.
3. Меню **File → Add local repository** → выберите папку `detective-board`. Если программа скажет, что это не репозиторий, нажмите предложенную ссылку **create a repository**.
4. Если на вкладке **Changes** есть файлы, впишите внизу слева любое название (например, `первая версия`) и нажмите **Commit**.
5. Нажмите **Publish repository**. **Снимите галочку «Keep this code private»** и подтвердите.

### Шаг 2. Включите GitHub Pages

1. Откройте свой репозиторий на сайте github.com.
2. **Settings** (вверху репозитория) → **Pages** (слева).
3. В разделе **Build and deployment**, в списке **Source**, выберите **GitHub Actions**. Кнопки «Save» нет, выбор сохраняется сам.

### Шаг 3. Запустите публикацию

1. Откройте вкладку **Actions**.
2. Слева выберите **Deploy to GitHub Pages** → справа **Run workflow** → зелёная кнопка **Run workflow**.
3. Подождите пару минут, пока у запуска не появится зелёная галочка.

Красный крестик у самого первого запуска — это нормально, если он случился до шага 2. Важен результат нового запуска.

### Шаг 4. Проверьте ссылку

Откройте в браузере `https://ВАШ-ЛОГИН.github.io/detective-board/manifest.json` (если назвали репозиторий иначе, подставьте его название). Должен показаться текст, начинающийся с `{ "name": "Детективная доска"`. Точный адрес сайта также написан в **Settings → Pages**.

### Шаг 5. Подключите в Owlbear Rodeo

1. На <https://www.owlbear.rodeo> откройте свой профиль и нажмите **Add Extension**.
2. Вставьте ссылку на `manifest.json` (именно на этот файл, а не на репозиторий).
3. Включите расширение в комнате: галочкой при создании новой комнаты или через меню расширений в уже открытой.
4. Зайдите вторым игроком (например, из другого браузера) и проверьте, что у него всё видно.

### Как обновлять

Изменили файлы → в GitHub Desktop **Commit**, затем **Push origin**. Публикация запустится сама. Если через несколько минут изменения не видны, обновите страницу Owlbear Rodeo; если менялся `manifest.json`, удалите расширение и добавьте ссылку заново.

## Другие способы загрузки

### Через сайт, без программ

1. Создайте репозиторий: **+ → New repository**, имя `detective-board`, тип **Public** → **Create repository**.
2. Нажмите ссылку **uploading an existing file** и загрузите **содержимое** папки `detective-board` (не саму папку) в два захода, потому что сайт принимает не больше 100 файлов за раз. Сначала перетащите папку `public` и нажмите **Commit changes**. Затем **Add file → Upload files**, перетащите `src`, `scripts`, `index.html`, `package.json`, `package-lock.json`, `tsconfig.json`, `vite.config.ts`, `README.md` и снова нажмите **Commit changes**. Папки `node_modules` и `dist` **не загружайте**.
3. Папка `.github` скрытая и при перетаскивании легко теряется, поэтому создайте файл вручную: **Add file → Create new file**, в поле имени впишите `.github/workflows/deploy.yml` (косые черты сами создадут папки), вставьте содержимое этого файла с компьютера → **Commit changes**.
4. Перейдите к шагу 2.

### Через командную строку (GitHub CLI)

Установите [git](https://git-scm.com) и [GitHub CLI](https://cli.github.com), затем в папке проекта:

```bash
gh auth login
git init                      # не повредит, если репозиторий уже есть
git add -A
git commit -m "первая версия" # если нечего сохранять, это не ошибка
gh repo create detective-board --public --source=. --push
```

Если отправка отклонена со словами про `workflow scope`, выполните `gh auth refresh -s workflow`, затем `git push -u origin HEAD`. Дальше — шаг 2.

## Если что-то не так

| Что видно | Что сделать |
|---|---|
| Ссылка показывает 404 | Дождитесь зелёной галочки в **Actions**. Проверьте логин и название репозитория в адресе. |
| Ошибка `Get Pages site failed` | Не выполнен шаг 2. Выберите **GitHub Actions** и запустите заново. |
| В **Actions** нет «Deploy to GitHub Pages» | Файл `.github/workflows/deploy.yml` не загрузился или лежит не в корне репозитория. |
| Ошибка на `npm ci` | Не загружен `package-lock.json` или он не соответствует `package.json` (выполните `npm install` и загрузите оба файла). |
| `Failed to fetch` в Owlbear Rodeo | Откройте ту же ссылку в браузере: она должна показывать текст манифеста без входа в аккаунт. |
| У кого-то из игроков не грузится `github.io` | Некоторые сети его блокируют. Используйте запасной вариант ниже. |

## Запасной вариант: Cloudflare Pages

Тоже бесплатно и с постоянной HTTPS-ссылкой. Нужный заголовок `Access-Control-Allow-Origin: *` задан в `public/_headers`.

1. Сначала загрузите проект на GitHub (шаг 1).
2. На <https://dash.cloudflare.com>: **Workers & Pages** → **Create application** → внизу страницы ссылка на Pages (**Get started**) → **Import an existing Git repository**.
3. Выберите репозиторий → **Begin setup**. Build command: `npm run build`, Build output directory: `dist`. Переменную `BASE_PATH` задавать не нужно.
4. **Save and Deploy**. Ссылка: `https://ИМЯ-ПРОЕКТА.pages.dev/manifest.json`.

## Запуск на своём компьютере

Нужен [Node.js](https://nodejs.org) 22.12 или новее.

```bash
npm install
npm run dev
```

Ссылка для Owlbear Rodeo: `http://localhost:5173/manifest.json`. Она работает только на вашем компьютере и только пока запущена команда.
