import { demoSession } from '../components/Session';
import { byText, last, type Director } from './director';

/**
 * Draaiboek van de pitch-demo (ongeveer twee minuten). De verteller legt uit wat er gebeurt;
 * de cursor doet het echt in de app. Pas teksten hier aan; de rest volgt vanzelf.
 */

const ASSISTANT_HISTORY = 'westfalen-assistent-gesprek';
const ASSISTANT_VOICE = 'westfalen-assistent-voorlezen';
const VIEW_KEY = 'westfalen-view-mode';

/** Instellingen die de demo tijdelijk aanpast en na afloop terugzet. */
export function snapshotSettings() {
  const keys = [ASSISTANT_VOICE, VIEW_KEY];
  const saved = keys.map((k) => [k, localStorage.getItem(k)] as const);
  return () =>
    saved.forEach(([k, v]) => {
      if (v === null) localStorage.removeItem(k);
      else localStorage.setItem(k, v);
    });
}

const answerCount = () => document.querySelectorAll('.chat .chat-assistent').length;
const thinking = () => !!document.querySelector('.chat-thinking');

async function ask(d: Director, question: string) {
  const before = answerCount();
  await d.type('#assistantInput', question);
  await d.click('.ask-form button[type="submit"]');
  d.hideCursor();
  await d.waitFor(() => answerCount() > before && !thinking());
  await d.sleep(400);
}

export async function runPitch(d: Director) {
  // Het spel past niet in een pitch; app of portaal blijft zoals de presentator het had staan.
  if (localStorage.getItem(VIEW_KEY) === 'game') localStorage.setItem(VIEW_KEY, 'app');
  localStorage.removeItem(ASSISTANT_HISTORY);
  localStorage.setItem(ASSISTANT_VOICE, 'aan');
  demoSession.end();

  /* 1. Het probleem */
  d.chapter(0);
  await d.go('/inloggen');
  await d.say(
    'Stel je voor: je bent achtenzeventig, je krijgt thuis zuurstof, en je wilt weten wanneer de volgende levering komt. Nu betekent dat: een nummer opzoeken, bellen, en in de wacht staan.',
  );
  await d.say(
    'Daarom hebben we de Westfalen Patiëntenapp gebouwd. Ik log in als onze fictieve demopatiënt.',
    () => d.point('.login-button'),
  );
  await d.click('.login-button');
  await d.sleep(1500);
  if (document.querySelector('.intro-skip')) await d.click('.intro-skip');
  await d.find('.home-header');

  /* 2. Startscherm */
  d.chapter(1);
  await d.sleep(400);
  await d.say(
    'Op het startscherm ziet de patiënt meteen wanneer de monteur komt: de datum, het tijdvak en de status. Geen telefoontje nodig.',
    () => d.point(() => document.querySelector('#visit-heading')?.parentElement),
  );
  await d.say(
    'Daaronder staat de eerstvolgende zuurstoflevering.',
    () => d.point(() => document.querySelector('#delivery-heading')?.parentElement),
  );
  await d.say(
    'Bovenaan staan vier grote knoppen, met eenvoudig Nederlands en een duidelijk label bij elk pictogram. Gemaakt voor ouderen die weinig ervaring hebben met apps.',
    () => d.point('.tile-grid'),
  );

  /* 3. Zelf regelen */
  d.chapter(2);
  await d.say('Ik geef een tellerstand door. Die heeft de patiënt nodig voor de vergoeding van de stroomkosten.', async () => {
    await d.click(byText('.tile', 'Tellerstand'));
    await d.click('.choice-list .action-tile');
  });
  await d.say(
    'De app laat de vorige stand zien, zodat je weet wat je kunt verwachten.',
    () => d.point('.last-reading', { highlight: true }),
  );
  await d.say(
    'Ik vul de uren in. Is de nieuwe stand lager dan de vorige, dan vraagt de app om het te controleren. Na het versturen krijgt de patiënt direct een ontvangstbevestiging.',
    () => d.type('#hours', '12650', { caption: false }),
  );
  await d.go('/accessoires');
  await d.say(
    'Bij accessoires ziet de patiënt alleen wat bij zijn eigen apparaat past, met foto en korte uitleg. Hij kiest een aantal, controleert het adres en krijgt een aanvraagnummer.',
    () => d.point('.accessory-list'),
  );

  /* 4. AI-assistent */
  d.chapter(3);
  await d.go('/');
  await d.say(
    'En nu het AI-deel: de digitale assistent. Je stelt gewoon een vraag, getypt of ingesproken.',
    () => d.point('.assistant-banner'),
  );
  await d.click('.assistant-banner');
  await d.find('#assistantInput');

  await ask(d, 'Wanneer komt mijn zuurstof?');
  await d.point(last('.chat .chat-assistent'));
  await d.waitForAppSpeech();
  await d.say('De assistent antwoordt met de eigen afspraakgegevens van de patiënt, en leest het antwoord hardop voor.');

  // Voor de volgende vragen praat de verteller; het voorlezen gaat even uit.
  const voiceToggle = document.querySelector<HTMLInputElement>('.assistant-tools input[type="checkbox"]');
  if (voiceToggle?.checked) voiceToggle.click();

  await ask(d, 'Mijn neus is droog');
  await d.say(
    'Zegt de patiënt: mijn neus is droog, dan herkent de assistent het probleem en stelt hij de bevochtiger voor die bij zijn apparaat past. Eén klik, en hij kan hem aanvragen.',
    () => d.point(() => last('.chat .chat-product')() ?? last('.chat .chat-assistent')()),
  );

  await ask(d, 'Ik krijg geen lucht');
  await d.point(last('.chat .chat-acuut'));
  await d.waitForAppSpeech();
  await d.say(
    'En bij een noodsituatie verschijnt meteen een knop om 112 te bellen. Veiligheid gaat altijd voor. De assistent geeft geen medisch advies.',
    () => d.point(last('.chat a[href="tel:112"]')),
  );

  /* 5. Slim contact */
  d.chapter(4);
  await d.go('/contact');
  await d.say(
    'Bij contact staat een grote belknop. Voor vragen die kunnen wachten is er een formulier.',
    () => d.point('.call-card'),
  );
  await d.say('Terwijl de patiënt typt, kiest de app zelf het juiste onderwerp.', async () => {
    await d.type('#message', 'Mijn apparaat piept steeds en geeft een alarm.', { caption: false });
    await d.point('.radio-group');
  });
  await d.say(
    'En omdat dit niet kan wachten, krijgt de vraag voorrang en wijst de app op het telefoonnummer.',
    () => d.point(() => document.querySelector('#message')?.closest('form')?.querySelector('.notice')),
  );
  await d.click(() => document.querySelector('#message')?.closest('form')?.querySelector('button[type="submit"]'));
  await d.say(
    'Na het versturen krijgt de patiënt een ontvangstnummer. De vraag staat bij de klantenservice bovenaan.',
    () => d.point('.notice-success'),
  );

  /* 6. Resultaat */
  d.chapter(5);
  d.hideCursor();
  await d.go('/');
  await d.say(
    'Het resultaat: minder telefoontjes voor de klantenservice, en meer zelfstandigheid voor de patiënt. Dit prototype is in een paar dagen met AI gebouwd, en staat live. Probeer het zelf!',
  );
}
