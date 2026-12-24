/// <reference lib="esnext" />
// Russian lines of the toolbar, the open screen, the steps, the messages and the help.
// Glossary, the same words everywhere: Listen (app name) stays Listen, voice = голос, sentence = предложение,
// chapter = глава, speed = скорость, settings = настройки, document = документ, read aloud = читать вслух.
// Kept as is: PDF, TXT, MD, Chrome, Safari, Edge, Firefox. Russian in «ты», no dashes
export const RU_APP: Record<string, string> = {
  // toolbar
  'Library: your texts, open a file or paste text': 'Библиотека: твои тексты, открыть файл или вставить текст',
  Contents: 'Содержание',
  'Open another text': 'Открыть другой текст',
  'This text could not be kept in this browser (no space left); it stays open until the page is closed.': 'Этот текст не получилось сохранить в браузере (нет места); он открыт, пока страница не закрыта.',
  'This text could not be opened just now. It is still in your library: reload the page and try again.': 'Сейчас этот текст не получилось открыть. Он остался в библиотеке: перезагрузи страницу и попробуй ещё раз.',
  Help: 'Справка',
  Settings: 'Настройки',
  'Language: English (click for Russian)': 'Язык: русский (нажми для английского)',
  'Light theme. Click: dark theme': 'Светлая тема. Нажми: тёмная тема',
  'Dark theme. Click: system theme': 'Тёмная тема. Нажми: как в системе',
  'System theme, now dark. Click: light theme': 'Как в системе, сейчас тёмная. Нажми: светлая тема',
  'System theme, now light. Click: light theme': 'Как в системе, сейчас светлая. Нажми: светлая тема',
  'How to use': 'Как пользоваться',
  Close: 'Закрыть',
  // open screen
  'Continue listening': 'Продолжай слушать',
  'Start listening': 'Начни слушать',
  Continue: 'Продолжить',
  Start: 'Начать',
  'Listen to any text': 'Слушай любой текст',
  'Open a PDF or a text file, or paste text. Your browser reads it aloud in English or Russian. Free, no ads, no limits, your files stay on your device.':
    'Открой PDF или текстовый файл либо вставь текст. Браузер прочитает его вслух на английском или русском. Бесплатно, без рекламы и ограничений, файлы остаются на твоём устройстве.',
  'Open a file': 'Открыть файл',
  'PDF, TXT or MD. On a computer you can also drop a file anywhere on this page.': 'PDF, TXT или MD. На компьютере файл можно просто перетащить на страницу.',
  'Or paste text': 'Или вставь текст',
  'Paste a chapter, an article or any text here': 'Вставь сюда главу, статью или любой текст',
  'Read aloud': 'Читать вслух',
  'Front matter': 'Начало книги',
  Beginning: 'Начало',
  'Part {n}': 'Часть {n}',
  'Pasted text': 'Вставленный текст',
  // steps
  Steps: 'Шаги',
  Open: 'Открыть',
  Text: 'Текст',
  Listen: 'Слушать',
  'Reading page {n} of {m}': 'Читаю страницу {n} из {m}',
  'Cutting out pictures: page {n} of {m} with pictures': 'Вырезаю картинки: страница {n} из {m} с картинками',
  'Opening the file': 'Открываю файл',
  // messages
  'This browser cannot read aloud. Try Chrome, Safari, Edge or Firefox.': 'Этот браузер не умеет читать вслух. Попробуй Chrome, Safari, Edge или Firefox.',
  'This PDF is pictures of pages (a scan). Listen cannot read pictures yet. Open a PDF with text, or paste the text.':
    'Этот PDF состоит из картинок страниц (скан). Listen пока не читает картинки. Открой PDF с текстом или вставь текст.',
  'There is no text to read in this file.': 'В этом файле нет текста для чтения.',
  'This file type is not supported yet. Open a PDF or a text file (TXT, MD), or paste the text.': 'Такой тип файла пока не поддерживается. Открой PDF или текстовый файл (TXT, MD) либо вставь текст.',
  'The file is over 200 MB.': 'Файл больше 200 МБ.',
  'This file could not be read. It may be damaged or locked with a password.': 'Не получилось прочитать файл. Возможно, он повреждён или защищён паролем.',
  'The voice stopped with an error: {error}. Press ▶ to try again.': 'Голос остановился с ошибкой: {error}. Нажми ▶, чтобы попробовать снова.',
  'The browser voice did not start. Chrome on a Mac sometimes hangs its voice for every site until it is restarted: quit Chrome completely (⌘Q) and open it again, or open this page in Safari. Then press ▶.': 'Голос браузера не начал читать. Chrome на Mac иногда зависает с голосом сразу для всех сайтов до перезапуска: закрой Chrome полностью (⌘Q) и открой снова или открой эту страницу в Safari. Потом нажми ▶.',
  'The browser did not allow the voice to start. Press ▶ again.': 'Браузер не разрешил включить голос. Нажми ▶ ещё раз.',
  'This voice is not available. Pick another voice in ⚙️ Settings and press ▶.': 'Этот голос недоступен. Выбери другой голос в ⚙️ Настройках и нажми ▶.',
  '{h} h {m} min left': 'осталось {h} ч {m} мин',
  '{m} min left': 'осталось {m} мин',
  'Less than a minute left': 'осталось меньше минуты',
  // help
  'The buttons around ▶ go back or forward: the nearest pair by a sentence, the next by a paragraph, the outer by a chapter. The 1× button changes the speed.':
    'Кнопки вокруг ▶ переходят назад или вперёд: ближняя пара на предложение, следующая на абзац, крайняя на главу. Кнопка 1× меняет скорость.',
  'The ☀ or 🌙 button shows the theme in use. A click moves Light, then Dark, then Auto. An A on the icon means Auto: the page follows the theme of your system and changes with it at once. The choice is kept for this app only.':
    'Кнопка ☀ или 🌙 показывает тему, которая включена. Нажатие переключает по кругу: светлая, тёмная, Авто. Буква A на значке значит Авто: страница берёт тему твоей системы и меняется вместе с ней сразу. Выбор помнится только для этого приложения.',
  'Keys: Space plays and pauses, ← and → go one sentence back or forward, Shift+← and Shift+→ one paragraph.':
    'Клавиши: пробел запускает и ставит на паузу, ← и → переходят на предложение назад или вперёд, Shift+← и Shift+→ на абзац.',
  '📚 Library keeps every text you opened with its place; 📑 Contents shows the parts, switches them off and jumps to a page. On a wide screen the parts are also listed next to the text.':
    '📚 Библиотека хранит каждый открытый текст вместе с местом, где ты остановился; 📑 Содержание показывает части, выключает их и переходит на страницу. На широком экране части перечислены ещё и рядом с текстом.',
  '🌐 in the top bar and under the title translates an English text into Russian or back, on this device, and reads the translation.':
    '🌐 в верхней панели и под названием переводит английский текст на русский или обратно прямо на этом устройстве и читает перевод.',
  'Open a PDF or a text file, or paste text.': 'Открой PDF или текстовый файл либо вставь текст.',
  'Press ▶. The sentence being read is highlighted; tap any sentence to start from it.': 'Нажми ▶. Предложение, которое читается, подсвечено; нажми на любое предложение, чтобы читать с него.',
  '⚙️ picks the English and the Russian voice. Each paragraph is read by the voice of its language.': 'В ⚙️ выбираются английский и русский голос. Каждый абзац читается голосом своего языка.',
  'The book and your place in it stay in this browser: come back later and press ▶.': 'Книга и место, где ты остановился, сохраняются в этом браузере: вернись позже и нажми ▶.',
  'Coming next: better voices that play with the phone locked, audio files to download.':
    'Скоро: голоса лучше, которые читают при заблокированном телефоне, аудиофайлы для скачивания.',
  'Listen is still open in another tab with an older version. Close that tab or reload it, and this page goes on by itself.':
    'Listen ещё открыт в другой вкладке в старой версии. Закрой ту вкладку или перезагрузи её, и эта страница продолжит сама.',
  'Listen was updated in another tab. Reload this page to keep saving your place.':
    'Listen обновился в другой вкладке. Перезагрузи эту страницу, чтобы место чтения снова сохранялось.',
  'Your texts are taking long to open. Close the other Listen tabs and windows (⌘⇧A finds them), then reload this page. Nothing is lost.':
    'Твои тексты долго открываются. Закрой другие вкладки и окна Listen (⌘⇧A их находит), потом перезагрузи эту страницу. Ничего не потеряно.',
};
