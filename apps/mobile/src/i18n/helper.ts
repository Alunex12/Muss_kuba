import { bundledCatalog } from '@musskuba/core';
import { done, notes } from './notes.ts';
import { count, de } from './patterns.ts';
import { finder, language, type Extra, type Help, type Lang } from './tr.ts';

/**
 * What the kitchen helper says, in French and Arabic. packages/core/src/assistant.ts writes its answers in English, and `inWords` turns
 * the finished text over: line by line, a whole paragraph if it is known, otherwise sentence by sentence.
 * apps/mobile/test/helper.test.ts asks it about everything and fails when something stays in English.
 */
type Row = [en: string, fr: string, ar: string];
const fixed: Row[] = [
  // Questions it offers
  ['Guess what I’m in the mood for', 'Devine de quoi j’ai envie', 'خمّن ما الذي أشتهيه'], ['What can I cook?', 'Que puis-je cuisiner ?', 'ماذا أطبخ؟'], ['Something under 20 minutes', 'Un plat en moins de 20 minutes', 'شيء في أقل من 20 دقيقة'], ['How do I add a recipe?', 'Comment ajouter une recette ?', 'كيف أضيف وصفة؟'],
  ['What am I missing?', 'Que me manque-t-il ?', 'ماذا ينقصني؟'], ['Show me the steps', 'Montre-moi les étapes', 'أرني الخطوات'], ['Next step', 'Étape suivante', 'الخطوة التالية'], ['Something else', 'Autre chose', 'شيء آخر'], ['Start again', 'Recommencer', 'ابدأ من جديد'], ['Yes, that’s it', 'Oui, c’est ça', 'نعم، هذا هو'], ['Not that one', 'Pas celui-là', 'ليس هذا'],
  ['Yes', 'Oui', 'نعم'], ['A little', 'Un peu', 'قليلًا'], ['Not really', 'Pas vraiment', 'ليس تمامًا'], ['Don’t mind', 'Peu importe', 'لا يهم'], ['Boiled eggs', 'Œufs à la coque ou durs', 'بيض مسلوق'], ['Scrambled eggs', 'Œufs brouillés', 'بيض مخفوق'], ['Fried eggs', 'Œufs au plat', 'بيض مقلي'], ['Poached eggs', 'Œufs pochés', 'بيض مطهو في الصلصة'],
  // Buttons
  ['Open Preferences', 'Ouvrir Préférences', 'افتح التفضيلات'], ['Open Recipes', 'Ouvrir Recettes', 'افتح الوصفات'], ['Open Kitchen', 'Ouvrir Cuisine', 'افتح المطبخ'], ['Open Saved', 'Ouvrir Enregistrés', 'افتح المحفوظة'], ['Open the list', 'Ouvrir la liste', 'افتح القائمة'], ['Open Use it soon', 'Ouvrir « À utiliser vite »', 'افتح “استخدمه قريبًا”'],
  // Timers and the next steps
  ['Start the timer', 'Lance le minuteur', 'شغّل المؤقت'], ['Stop all timers', 'Arrête tous les minuteurs', 'أوقف كل المؤقتات'], ['How long is left?', 'Combien de temps reste-t-il ?', 'كم بقي؟'], ['What can I do meanwhile?', 'Que faire en attendant ?', 'ماذا أحضّر الآن؟'],
  ['No timer is running.', 'Aucun minuteur ne tourne.', 'لا يوجد مؤقت يعمل.'], ['For how long?', 'Pour combien de temps ?', 'لأي مدة؟'], ['Which timer?', 'Quel minuteur ?', 'أي مؤقت؟'], ['The timer is stopped.', 'Le minuteur est arrêté.', 'أُوقف المؤقت.'], ['The timers are stopped.', 'Les minuteurs sont arrêtés.', 'أُوقفت المؤقتات.'],
  ['I can set a timer from 10 seconds to 12 hours.', 'Je peux régler un minuteur de 10 secondes à 12 heures.', 'أستطيع ضبط مؤقت من 10 ثوانٍ إلى 12 ساعة.'], ['That’s a lot of timers already. Stop one first.', 'Il y a déjà beaucoup de minuteurs. Arrêtez-en un d’abord.', 'هناك مؤقتات كثيرة. أوقف واحدًا أولًا.'],
  ['Timers run while you cook a dish. Open one, tap “Start cooking”, then ask me again.', 'Les minuteurs marchent pendant que vous cuisinez un plat. Ouvrez-en un, touchez « Commencer à cuisiner », puis redemandez-moi.', 'تعمل المؤقتات أثناء طبخ طبق. افتح طبقًا واضغط “ابدأ الطبخ” ثم اسألني مجددًا.'],
  ['Start cooking a dish first. Then I can tell you what to have ready for the next steps.', 'Commencez d’abord à cuisiner un plat. Je vous dirai ensuite quoi préparer pour la suite.', 'ابدأ طبخ طبق أولًا، ثم أخبرك بما تجهّزه للخطوات التالية.'],
  ['Nothing to prepare right now. Stay with this step.', 'Rien à préparer pour l’instant. Restez sur cette étape.', 'لا شيء لتحضيره الآن. ابقَ مع هذه الخطوة.'],
  // Short answers
  ['I didn’t get that. I only know about cooking, your recipes and this app. Try one of these, or say it another way.', 'Je n’ai pas compris. Je ne connais que la cuisine, vos recettes et cette app. Essayez l’une de ces questions, ou dites-le autrement.', 'لم أفهم. أعرف فقط الطبخ ووصفاتك وهذا التطبيق. جرّب أحد هذه الأسئلة أو قلها بطريقة أخرى.'],
  ['I don’t know that ingredient, so I can’t suggest a swap for it.', 'Je ne connais pas cet ingrédient, donc je ne peux pas proposer de remplacement.', 'لا أعرف هذا المكوّن، لذلك لا أستطيع اقتراح بديل له.'],
  ['Ask me about a dish, a swap or the app.', 'Demandez-moi un plat, un remplacement ou de l’aide sur l’app.', 'اسألني عن طبق أو بديل أو عن التطبيق.'], ['Hello! What are we cooking?', 'Bonjour ! On cuisine quoi ?', 'مرحبًا! ماذا سنطبخ؟'], ['You’re welcome. Enjoy your meal!', 'Avec plaisir. Bon appétit !', 'على الرحب والسعة. بالهناء والشفاء!'], ['Enjoy!', 'Bon appétit !', 'بالهناء!'],
  ['How about these?', 'Et ceux-ci ?', 'ما رأيك بهذه؟'], ['That’s all that fits what you have.', 'C’est tout ce qui va avec ce que vous avez.', 'هذا كل ما يناسب ما لديك.'], ['That’s before the first step.', 'C’est avant la première étape.', 'هذا قبل الخطوة الأولى.'], ['Read the label.', 'Lisez l’étiquette.', 'اقرأ الملصق.'], ['Read the label first.', 'Lisez d’abord l’étiquette.', 'اقرأ الملصق أولًا.'],
  ['There’s no swap that works.', 'Aucun remplacement ne convient.', 'لا يوجد بديل مناسب.'], ['There’s no swap for it.', 'Il n’y a pas de remplacement.', 'لا بديل له.'], ['There’s no swap for that.', 'Il n’y a pas de remplacement.', 'لا بديل لذلك.'], ['Leave it out.', 'Laissez-le de côté.', 'اتركه.'], ['Leave them out.', 'Laissez-les de côté.', 'اتركها.'],
  ['I check the ingredients in the recipe, not what’s inside a packet, so read labels too.', 'Je vérifie les ingrédients de la recette, pas ce que contient un paquet : lisez aussi les étiquettes.', 'أتحقّق من مكوّنات الوصفة لا مما في العبوات، فاقرأ الملصقات أيضًا.'], ['To hide it everywhere, add it under “Never use” in Preferences.', 'Pour le masquer partout, ajoutez-le sous « Ne jamais utiliser » dans Préférences.', 'لإخفائه في كل مكان أضفه تحت “لا أستخدمه أبدًا” في التفضيلات.'],
  ['Packaged foods vary, so check labels if you have an allergy.', 'Les produits emballés varient : lisez les étiquettes en cas d’allergie.', 'تختلف المنتجات المعبّأة، فاقرأ الملصقات إن كانت لديك حساسية.'], ['Whether the meat is halal depends on where you buy it.', 'Que la viande soit halal dépend de l’endroit où vous l’achetez.', 'كون اللحم حلالًا يعتمد على مكان شرائه.'],
  ['Which one works depends on the dish. Tell me what you’re making for exact amounts.', 'Le bon choix dépend du plat. Dites-moi ce que vous préparez pour des quantités exactes.', 'يعتمد الأنسب على الطبق. قل لي ماذا تحضّر لأعطيك كميات دقيقة.'], ['Spoons and cups vary, so weigh it if it matters.', 'Les cuillères et les tasses varient : pesez si c’est important.', 'تختلف الملاعق والأكواب، فاستخدم الميزان إن كانت الدقة مهمة.'],
  ['That depends on the ingredient, because a cup of flour weighs much less than a cup of sugar.', 'Cela dépend de l’ingrédient : une tasse de farine pèse bien moins qu’une tasse de sucre.', 'يعتمد ذلك على المكوّن، فكوب الطحين أخف بكثير من كوب السكر.'], ['Ask me with the ingredient, like “200 g of flour in cups”.', 'Précisez l’ingrédient, par exemple « 200 g flour in cups ».', 'اذكر المكوّن، مثل “200 g flour in cups”.'],
  ['I can check for the ingredients in this app, and for fish, shellfish, nuts, dairy, eggs, gluten, soy and sesame.', 'Je peux vérifier les ingrédients de l’app, ainsi que poisson, fruits de mer, fruits à coque, produits laitiers, œufs, gluten, soja et sésame.', 'أستطيع التحقق من مكوّنات التطبيق، ومن السمك والمحار والقشريات والمكسرات والألبان والبيض والغلوتين والصويا والسمسم.'],
  ['Set what you can’t eat in Preferences, and dishes with it are hidden or get a swap. Always read labels too: I can’t see what’s in a packet.', 'Indiquez dans Préférences ce que vous ne pouvez pas manger : les plats concernés sont masqués ou adaptés. Lisez toujours les étiquettes : je ne vois pas ce que contient un paquet.', 'حدّد في التفضيلات ما لا تستطيع أكله، فتُخفى أطباقه أو يُقترح بديل. اقرأ الملصقات دائمًا، فأنا لا أرى ما في العبوات.'],
  ['I can’t judge that safely. If food smells odd, has mold, or sat out for more than 2 hours, throw it away. For health questions, ask a doctor or pharmacist.', 'Je ne peux pas en juger sans risque. Si un aliment sent bizarre, a moisi ou est resté plus de 2 heures dehors, jetez-le. Pour la santé, demandez à un médecin ou à un pharmacien.', 'لا أستطيع الحكم على ذلك بأمان. إن كانت رائحة الطعام غريبة أو عليه عفن أو بقي خارج الثلاجة أكثر من ساعتين فتخلّص منه. للأسئلة الصحية اسأل طبيبًا أو صيدليًا.'],
  ['Muss Kuba’s own recipes have no pork or alcohol, so I can’t help with that one.', 'Les recettes de Muss Kuba sont sans porc ni alcool, je ne peux donc pas aider pour celle-ci.', 'وصفات Muss Kuba بلا لحم خنزير أو كحول، لذلك لا أستطيع المساعدة في هذا.'], ['I don’t have a recipe for that. You can add one from a photo, a link or text, and then I can walk you through it.', 'Je n’ai pas de recette pour cela. Ajoutez-en une depuis une photo, un lien ou un texte, et je vous guiderai.', 'ليست لدي وصفة لذلك. أضف واحدة من صورة أو رابط أو نص، ثم أرشدك خطوة بخطوة.'],
  ['Your kitchen is empty. Tap what you have, or tell me: “I have eggs and rice”.', 'Votre cuisine est vide. Touchez ce que vous avez, ou dites-moi : « J’ai des œufs et du riz ».', 'مطبخك فارغ. اضغط على ما لديك أو قل لي: “عندي بيض وأرز”.'], ['Tell me what you have first, like “I have eggs, rice and onions”, or tap it in Kitchen.', 'Dites-moi d’abord ce que vous avez, comme « J’ai des œufs, du riz et des oignons », ou touchez-le dans Cuisine.', 'قل لي أولًا ماذا لديك، مثل “عندي بيض وأرز وبصل”، أو اضغط عليه في المطبخ.'],
  ['In Kitchen, tap “Use it soon” and pick what you want to finish. You can add a date. Dishes that use it then come first.', 'Dans Cuisine, touchez « À utiliser vite » et choisissez ce que vous voulez finir. Vous pouvez ajouter une date. Les plats qui l’utilisent passent alors en premier.', 'في المطبخ اضغط “استخدمه قريبًا” واختر ما تريد إنهاءه. يمكنك إضافة تاريخ. عندها تظهر الأطباق التي تستخدمه أولًا.'], ['To use soon:', 'À utiliser vite :', 'للاستخدام قريبًا:'], ['These dishes help:', 'Ces plats aident :', 'هذه الأطباق تساعد:'], ['past your date, so check it before you use it', 'date dépassée, vérifiez avant d’utiliser', 'تجاوز تاريخك، فتحقّق منه قبل استخدامه'],
  ['How do you want to cook them?', 'Comment voulez-vous les cuire ?', 'كيف تريد طهيها؟'],
  // The mood game
  ['Answer a few questions and I’ll guess a dish.', 'Répondez à quelques questions et je devinerai un plat.', 'أجب عن بعض الأسئلة وسأخمّن طبقًا.'], ['Is that it?', 'C’est ça ?', 'هل هذا هو؟'], ['You’re hard to read today. One of these, maybe?', 'Pas facile de vous deviner aujourd’hui. L’un de ceux-ci, peut-être ?', 'من الصعب تخمينك اليوم. ربما أحد هذه؟'], ['That was every dish I know.', 'C’étaient tous les plats que je connais.', 'هذه كل الأطباق التي أعرفها.'], ['No dish fits your preferences right now, so there’s nothing to guess.', 'Aucun plat ne convient à vos préférences pour l’instant, il n’y a donc rien à deviner.', 'لا طبق يناسب تفضيلاتك الآن، فلا شيء لأخمّنه.'],
  ['Is it a blanket-and-sofa kind of moment?', 'C’est un moment plaid et canapé ?', 'هل هي لحظة بطانية وأريكة؟'], ['something cozy', 'du réconfort', 'شيئًا دافئًا'], ['Do you feel like something fresh and bright?', 'Envie de quelque chose de frais et léger ?', 'هل تشتهي شيئًا منعشًا؟'], ['something fresh', 'de la fraîcheur', 'شيئًا منعشًا'], ['Are you up for some heat?', 'Partant pour du piquant ?', 'هل تريد شيئًا حارًا؟'], ['some heat', 'du piquant', 'شيئًا حارًا'],
  ['Is your sweet tooth talking?', 'Une envie de sucré ?', 'هل تشتهي شيئًا حلوًا؟'], ['something sweet', 'du sucré', 'شيئًا حلوًا'], ['Are you craving meat or fish?', 'Envie de viande ou de poisson ?', 'هل تشتهي لحمًا أو سمكًا؟'], ['meat or fish', 'de la viande ou du poisson', 'لحمًا أو سمكًا'], ['Would something cheesy or creamy make today better?', 'Du fromage ou de la crème rendraient-ils la journée meilleure ?', 'هل يحسّن يومك شيء بالجبن أو الكريمة؟'], ['something cheesy or creamy', 'du fromage ou du crémeux', 'شيئًا بالجبن أو الكريمة'],
  ['Do you want something you can eat with a spoon?', 'Quelque chose qui se mange à la cuillère ?', 'هل تريد شيئًا يؤكل بالملعقة؟'], ['a spoon', 'un plat à la cuillère', 'طبقًا يؤكل بالملعقة'], ['Do you want to eat with your hands?', 'Envie de manger avec les mains ?', 'هل تريد أن تأكل بيديك؟'], ['eating with your hands', 'manger avec les mains', 'الأكل باليدين'], ['Do you want something with a crunch?', 'Envie de croquant ?', 'هل تريد شيئًا مقرمشًا؟'], ['some crunch', 'du croquant', 'شيئًا مقرمشًا'],
  ['Are you properly hungry?', 'Vous avez vraiment faim ?', 'هل أنت جائع جدًا؟'], ['a proper meal', 'un vrai repas', 'وجبة مشبعة'], ['Is it a breakfast-at-any-hour kind of day?', 'Un jour à petit déjeuner à toute heure ?', 'هل هو يوم للفطور في أي ساعة؟'], ['breakfast', 'un petit déjeuner', 'فطورًا'], ['Would a bowl of pasta or noodles fix it?', 'Un bol de pâtes ou de nouilles ferait-il l’affaire ?', 'هل يكفيك طبق معكرونة أو نودلز؟'], ['pasta or noodles', 'des pâtes ou des nouilles', 'معكرونة أو نودلز'],
  ['Do you want something to put in the middle of the table and share?', 'Un plat à poser au milieu de la table et à partager ?', 'هل تريد طبقًا في وسط المائدة للمشاركة؟'], ['something to share', 'un plat à partager', 'شيئًا للمشاركة'], ['Do you want to be eating within 20 minutes?', 'Vous voulez manger dans 20 minutes ?', 'هل تريد أن تأكل خلال 20 دقيقة؟'], ['something quick', 'quelque chose de rapide', 'شيئًا سريعًا'], ['Would you rather let the oven do the work?', 'Vous préférez laisser faire le four ?', 'هل تفضّل أن يقوم الفرن بالعمل؟'], ['the oven doing the work', 'un plat au four', 'طبقًا في الفرن'], ['Does rice sound right?', 'Du riz, ça vous tente ?', 'هل يناسبك الأرز؟'],
  // How the app works
  ['Type what you need at the top of the list, or open a dish and tap “Add missing items to list”. The list adds up what several dishes need. You can share it, tick things off, and put them in your kitchen when you’re home.', 'Écrivez ce qu’il vous faut en haut de la liste, ou ouvrez un plat et touchez « Ajouter les ingrédients manquants à la liste ». La liste additionne les besoins de plusieurs plats. Vous pouvez la partager, cocher, puis tout mettre dans votre cuisine en rentrant.', 'اكتب ما تحتاجه في أعلى القائمة، أو افتح طبقًا واضغط زر إضافة المكوّنات الناقصة إلى القائمة. تجمع القائمة ما تحتاجه عدة أطباق. يمكنك مشاركتها وتحديد ما اشتريته ثم وضعه في مطبخك.'],
  ['Paste the Instagram link under “Add a recipe”. Instagram doesn’t give captions to other apps, so take a screenshot of the caption and add it there. I join two overlapping screenshots into one recipe, and the link is kept.', 'Collez le lien Instagram sous « Ajouter une recette ». Instagram ne donne pas ses légendes aux autres apps : faites une capture de la légende et ajoutez-la. Je réunis deux captures qui se chevauchent en une recette, et le lien est gardé.', 'الصق رابط إنستغرام في “إضافة وصفة”. لا يعطي إنستغرام التعليقات لتطبيقات أخرى، فالتقط صورة للتعليق وأضفها هناك. أجمع لقطتين متداخلتين في وصفة واحدة ويبقى الرابط محفوظًا.'],
  ['Paste the TikTok link under “Add a recipe”. The app reads the caption, and the words on the cover picture if the caption isn’t enough. For steps shown only in the video, save the video and add it from your library.', 'Collez le lien TikTok sous « Ajouter une recette ». L’app lit la légende, et les mots de l’image de couverture si elle ne suffit pas. Pour des étapes visibles seulement dans la vidéo, enregistrez-la et ajoutez-la depuis votre galerie.', 'الصق رابط تيك توك في “إضافة وصفة”. يقرأ التطبيق التعليق، وكلمات صورة الغلاف إن لم يكفِ. للخطوات الظاهرة في الفيديو فقط احفظ الفيديو وأضفه من مكتبتك.'],
  ['Paste the pin under “Add a recipe”. Pinterest only gives a title and a small picture, so a screenshot of the pin works better. If the pin leads to a recipe website, paste that link: the whole recipe comes in.', 'Collez l’épingle sous « Ajouter une recette ». Pinterest ne donne qu’un titre et une petite image : une capture de l’épingle marche mieux. Si elle mène à un site de recettes, collez ce lien-là : toute la recette arrive.', 'الصق الدبوس في “إضافة وصفة”. لا يعطي بينترست إلا عنوانًا وصورة صغيرة، لذلك لقطة الشاشة أفضل. إن كان الدبوس يؤدي إلى موقع وصفات فالصق رابط الموقع لتصل الوصفة كاملة.'],
  ['In Kitchen, tap “Add your own ingredient”. Give it a name, then pick a drawing, a jar color, an emoji or a photo as its icon.', 'Dans Cuisine, touchez « Ajouter un ingrédient ». Donnez-lui un nom, puis choisissez un dessin, une couleur de bocal, un emoji ou une photo.', 'في المطبخ اضغط “أضف مكوّنًا خاصًا بك”. سمّه ثم اختر رسمًا أو لون مرطبان أو رمزًا تعبيريًا أو صورة.'],
  ['Open “Add a recipe”. You can use photos, screenshots, a video with words on screen, a link, or paste the text. Everything is read on this device, and you check it before saving.', 'Ouvrez « Ajouter une recette ». Utilisez des photos, des captures, une vidéo avec du texte à l’écran, un lien, ou collez le texte. Tout est lu sur cet appareil, et vous vérifiez avant d’enregistrer.', 'افتح “إضافة وصفة”. يمكنك استخدام صور أو لقطات شاشة أو فيديو فيه كلام مكتوب أو رابط أو لصق النص. يُقرأ كل شيء على هذا الجهاز وتراجعه قبل الحفظ.'],
  ['Preferences has “Same as phone”, “Light” and “Dark”.', 'Dans Préférences : « Comme le téléphone », « Clair » et « Sombre ».', 'في التفضيلات: “مثل الهاتف” و“فاتح” و“داكن”.'], ['Open a recipe you added, then tap Edit or Delete under its name. The built-in dishes can’t be changed.', 'Ouvrez une recette que vous avez ajoutée, puis touchez Modifier ou Supprimer sous son nom. Les plats de l’app ne peuvent pas être modifiés.', 'افتح وصفة أضفتها ثم اضغط تعديل أو حذف تحت اسمها. لا يمكن تغيير أطباق التطبيق.'],
  ['Set your diet and what you avoid in Preferences. Dishes that don’t fit are hidden or get a swap. Always read labels if you have an allergy: the app can’t see what’s in a packet.', 'Indiquez votre régime et ce que vous évitez dans Préférences. Les plats qui ne conviennent pas sont masqués ou adaptés. En cas d’allergie, lisez toujours les étiquettes : l’app ne voit pas ce que contient un paquet.', 'حدّد نظامك الغذائي وما تتجنّبه في التفضيلات. تُخفى الأطباق غير المناسبة أو يُقترح بديل. إن كانت لديك حساسية فاقرأ الملصقات دائمًا، فالتطبيق لا يرى ما في العبوات.'],
  ['While a timer runs, the app tells you when to stir or turn. You can switch that off in Preferences, under “Turn and stir reminders”.', 'Pendant un minuteur, l’app vous dit quand remuer ou retourner. Désactivable dans Préférences, sous « Rappels pour remuer et retourner ».', 'أثناء عمل المؤقت يخبرك التطبيق متى تحرّك أو تقلب. يمكنك إيقاف ذلك في التفضيلات تحت “تذكير بالتحريك والقلب”.'],
  ['Start cooking a dish and tap the speaker at the top. It reads each step aloud. On Android 13 and newer you can also turn on voice commands and say “next”, “repeat”, “back”, “set a timer for 5 minutes” or “I have no cream”. What it hears stays on the phone.', 'Commencez à cuisiner un plat et touchez le haut-parleur en haut. Chaque étape est lue à voix haute, en anglais. Sur Android 13 et plus, activez aussi les commandes vocales et dites en anglais « next », « repeat », « back », « set a timer for 5 minutes » ou « I have no cream ». Ce qui est entendu reste sur le téléphone.', 'ابدأ طبخ طبق واضغط مكبّر الصوت في الأعلى. تُقرأ كل خطوة بصوت عالٍ بالإنجليزية. على أندرويد 13 وأحدث يمكنك تشغيل الأوامر الصوتية وقول “next” أو “repeat” أو “back” أو “set a timer for 5 minutes” أو “I have no cream”. ما يسمعه يبقى على الهاتف.'],
  ['While a timer runs, Android shows it on the lock screen with a countdown. It goes away when the timer ends or you cancel it. You can switch it off in the phone’s notification settings for Muss Kuba, under “Timers on the lock screen”.', 'Pendant un minuteur, Android affiche un compte à rebours sur l’écran verrouillé. Il disparaît à la fin ou si vous l’annulez. Désactivable dans les réglages de notification du téléphone pour Muss Kuba, sous « Timers on the lock screen ».', 'أثناء عمل المؤقت يعرضه أندرويد على شاشة القفل مع عدّ تنازلي. يختفي عند انتهائه أو إلغائه. يمكنك إيقافه في إعدادات إشعارات Muss Kuba على الهاتف تحت “Timers on the lock screen”.'],
  ['Open a dish and tap “Start cooking”. Steps with a time show a timer button, and several timers can run at once. While you cook you can also ask me: “set a timer for 10 minutes”, “how long is left?” or “stop the timer”.', 'Ouvrez un plat et touchez « Commencer à cuisiner ». Les étapes minutées ont un bouton de minuteur, et plusieurs minuteurs peuvent tourner. En cuisinant, vous pouvez aussi me demander : « mets un minuteur de 10 minutes », « combien de temps reste-t-il ? » ou « arrête le minuteur ».', 'افتح طبقًا واضغط “ابدأ الطبخ”. للخطوات المحددة بوقت زر مؤقت، ويمكن تشغيل عدة مؤقتات معًا. أثناء الطبخ يمكنك أن تطلب مني: “اضبط مؤقت 10 دقائق” أو “كم بقي؟” أو “أوقف المؤقت”.'],
  ['Tap the heart on a dish to save it. Saved dishes are in the Saved tab.', 'Touchez le cœur d’un plat pour l’enregistrer. Vous le retrouvez dans l’onglet Enregistrés.', 'اضغط القلب على طبق لحفظه. تجد الأطباق في تبويب المحفوظة.'], ['I work offline, with no account and no subscription. What you type stays on this device, and I forget the conversation when the app closes.', 'Je fonctionne hors ligne, sans compte ni abonnement. Ce que vous écrivez reste sur cet appareil, et j’oublie la conversation quand l’app se ferme.', 'أعمل دون إنترنت ودون حساب أو اشتراك. ما تكتبه يبقى على هذا الجهاز، وأنسى المحادثة عند إغلاق التطبيق.'],
  ['I’m Muss Kuba’s built-in helper. I follow rules and look things up in the recipes on this device, so I’m quick and work offline, but I’m not an AI that can chat about anything. I can suggest dishes, find swaps, scale amounts, set timers, convert units, read out steps and explain the app.', 'Je suis l’assistant intégré de Muss Kuba. Je suis des règles et je cherche dans les recettes de cet appareil : je suis rapide et je marche hors ligne, mais je ne suis pas une IA qui parle de tout. Je propose des plats et des remplacements, j’adapte les quantités, je règle des minuteurs, je convertis des unités, je lis les étapes et j’explique l’app.', 'أنا مساعد Muss Kuba المدمج. أتبع قواعد وأبحث في وصفات هذا الجهاز، لذلك أنا سريع وأعمل دون إنترنت، لكنني لست ذكاءً اصطناعيًا يتحدث عن أي شيء. أقترح أطباقًا وبدائل، وأضبط الكميات والمؤقتات، وأحوّل الوحدات، وأعرض الخطوات وأشرح التطبيق.'],
  // Eggs and safe temperatures
  ['Lower large eggs from the fridge into boiling water, then count:', 'Plongez de gros œufs sortis du frigo dans l’eau bouillante, puis comptez :', 'أنزل بيضًا كبيرًا من الثلاجة في ماء مغلي ثم احسب:'], ['• Soft, with a runny yolk: 6 minutes', '• Mollet, jaune coulant : 6 minutes', '• طري وصفاره سائل: 6 دقائق'], ['• Medium, just set: 8 minutes', '• Mi-dur, juste pris : 8 minutes', '• متوسط ومتماسك قليلًا: 8 دقائق'], ['• Hard, firm all through: 10 to 12 minutes', '• Dur, bien ferme : 10 à 12 minutes', '• قاسٍ ومتماسك تمامًا: 10 إلى 12 دقيقة'], ['Cool them in cold water. Smaller eggs need about a minute less. Eggs are safest when the yolk is firm.', 'Refroidissez-les dans l’eau froide. Comptez une minute de moins pour de petits œufs. Un jaune ferme est le plus sûr.', 'برّدها في ماء بارد. البيض الأصغر يحتاج دقيقة أقل تقريبًا. البيض أكثر أمانًا حين يكون الصفار متماسكًا.'],
  ['Scrambled eggs take about 2 minutes over medium-low heat. Keep them moving, and stop when they are just set.', 'Les œufs brouillés prennent environ 2 minutes à feu moyen-doux. Remuez sans cesse et arrêtez dès qu’ils sont juste pris.', 'يحتاج البيض المخفوق نحو دقيقتين على نار بين الهادئة والمتوسطة. حرّكه باستمرار وتوقّف حين يتماسك قليلًا.'], ['Fried eggs take about 4 minutes in a little oil over medium heat, until the whites are set. Cover the pan for a firmer yolk.', 'Les œufs au plat prennent environ 4 minutes dans un peu d’huile à feu moyen, jusqu’à ce que le blanc soit pris. Couvrez pour un jaune plus ferme.', 'يحتاج البيض المقلي نحو 4 دقائق في قليل من الزيت على نار متوسطة حتى يتماسك البياض. غطِّ المقلاة لصفار أكثر تماسكًا.'], ['Eggs poached in a simmering sauce, as in Shakshuka, take about 6 minutes with the pan covered: whites set, yolks still soft.', 'Les œufs pochés dans une sauce frémissante, comme dans la chakchouka, prennent environ 6 minutes à couvert : blanc pris, jaune encore coulant.', 'البيض المطهو في صلصة على نار هادئة، كما في الشكشوكة، يحتاج نحو 6 دقائق مع تغطية المقلاة: بياض متماسك وصفار طري.'],
  ['Cook chicken and turkey until the thickest part reaches 74 °C (165 °F), with no pink meat and clear juices.', 'Cuisez poulet et dinde jusqu’à 74 °C (165 °F) dans la partie la plus épaisse, sans rose et avec un jus clair.', 'اطهُ الدجاج والديك الرومي حتى تبلغ أسمك نقطة 74 °م، بلا لون وردي وبعصارة صافية.'], ['Cook minced meat until the middle reaches 71 °C (160 °F), with no pink left. Whole cuts of beef and lamb are considered safe from 63 °C (145 °F) after a 3 minute rest.', 'Cuisez la viande hachée jusqu’à 71 °C (160 °F) au milieu, sans trace de rose. Les pièces entières de bœuf et d’agneau sont considérées sûres dès 63 °C (145 °F) après 3 minutes de repos.', 'اطهُ اللحم المفروم حتى يبلغ وسطه 71 °م بلا لون وردي. تُعد قطع البقر والضأن الكاملة آمنة من 63 °م بعد راحة 3 دقائق.'],
  ['Fish is done at 63 °C (145 °F), when it turns opaque and flakes easily.', 'Le poisson est cuit à 63 °C (145 °F), quand il devient opaque et se défait facilement.', 'ينضج السمك عند 63 °م، حين يصبح غير شفاف ويتفتّت بسهولة.'], ['Shrimp are done when they are pink, opaque and curled.', 'Les crevettes sont cuites quand elles sont roses, opaques et recourbées.', 'ينضج الروبيان حين يصبح ورديًا وغير شفاف ومنحنيًا.'], ['Eggs are safest when both the yolk and the white are firm. Dishes with egg should reach 71 °C (160 °F).', 'Les œufs sont plus sûrs quand le jaune et le blanc sont fermes. Les plats aux œufs doivent atteindre 71 °C (160 °F).', 'البيض أكثر أمانًا حين يتماسك الصفار والبياض. يجب أن تبلغ أطباق البيض 71 °م.'], ['Put leftovers in the fridge within 2 hours, eat them within 3 to 4 days, and reheat them to 74 °C (165 °F).', 'Mettez les restes au frigo dans les 2 heures, mangez-les sous 3 à 4 jours, et réchauffez-les à 74 °C (165 °F).', 'ضع البقايا في الثلاجة خلال ساعتين وكُلها خلال 3 إلى 4 أيام وسخّنها إلى 74 °م.'],
  // Diets
  ['vegan', 'végan', 'نباتي صرف'], ['vegetarian', 'végétarien', 'نباتي'], ['halal', 'halal', 'حلال'], ['gluten-free', 'sans gluten', 'خالٍ من الغلوتين'], ['dairy-free', 'sans produits laitiers', 'خالٍ من الألبان'], ['nut-free', 'sans fruits à coque', 'خالٍ من المكسرات'], ['free of shellfish', 'sans fruits de mer', 'خالٍ من المحار والقشريات'], ['sesame-free', 'sans sésame', 'خالٍ من السمسم'],
  ...notes, ...done,
];

const N = '(\\d+)';
const p = (re: string) => new RegExp(`^${re}$`, 'su');
type Say = (m: string[], h: Help) => string;
/** `step` is for a recipe's own words. They stay whole: half a step in another language is worse than none. */
type Wide = (m: string[], h: Help, step: (text: string) => string) => string;
const titles = new Set(bundledCatalog.recipes.map((r) => r.title));
/** "One-pot chicken and rice" is one dish, not two things in a list. */
function pieces(t: string): string[] {
  const out: string[] = [];
  const bits = t.split(/(, | and | or )/);
  for (let i = 0; i < bits.length; i += 2) {
    let n = bits.length;
    while (n > i + 1 && !titles.has(bits.slice(i, n).join(''))) n -= 2;
    out.push(bits.slice(i, Math.max(n, i + 1)).join(''));
    i = Math.max(n, i + 1) - 1;
  }
  return out;
}
const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
/** "onions, 200 g rice and 3 more", with each part looked up by itself. */
const list = (and: string, comma: string, more: (n: string) => string) => (t: string, h: Help): string => {
  const m = /^(.+) and (\d+) more$/.exec(t);
  const parts = pieces((m ? m[1]! : t).replace(/^any /, '')).map((x) => h.all(x));
  return m ? `${parts.join(comma)}${more(m[2]!)}` : parts.length < 2 ? parts[0]! : `${parts.slice(0, -1).join(comma)}${and}${parts.at(-1)}`;
};
const F = list(' et ', ', ', (n) => ` et ${n} de plus`);
const A = list(' و', '، ', (n) => ` و${n} غيرها`);
/** "yogurt instead of cream, oil instead of butter and …". */
const swaps = (t: string) => [...t.matchAll(/(?:^|, | and )(.+?) instead of ([^,]+?)(?=$|, .+? instead of | and .+? instead of )/g)].map((m) => [m[1]!, m[2]!] as const);
const SF = (t: string, h: Help) => swaps(t).map(([a, b]) => `${F(a, h)} au lieu ${de(F(b, h))}`).join(', ');
const SA = (t: string, h: Help) => swaps(t).map(([a, b]) => `${A(a, h)} بدل ${A(b, h)}`).join('، ');
const AR_MIN: [string, string, string, string] = ['دقيقة واحدة', 'دقيقتين', 'دقائق', 'دقيقة'];
const PEOPLE: [string, string, string, string] = ['شخص واحد', 'شخصين', 'أشخاص', 'شخصًا'];
const minF = (n: string) => `${n} ${Number(n) < 2 ? 'minute' : 'minutes'}`;
const minA = (n: string) => count(n, AR_MIN);

const QTY = '(?:less than )?[\\d/. ]*\\d';
const UNITS = 'kg|g|ml|l|cups?|tbsp|tsp|oz|lb';
const FU: Record<string, string> = { cup: 'tasse', cups: 'tasses', tbsp: 'c. à s.', tsp: 'c. à c.' };
const AU: Record<string, string> = { g: 'غ', kg: 'كغ', ml: 'مل', l: 'لتر', cup: 'كوب', cups: 'كوب', tbsp: 'ملعقة كبيرة', tsp: 'ملعقة صغيرة', oz: 'أونصة', lb: 'رطل' };
const measure = (t: string, units: Record<string, string>, less: string) => t.replace(/^less than /, less).replace(/ ([a-z]+)$/, (_, u: string) => ` ${units[u] ?? u}`);

/** A whole line with something in it that may hold sentences of its own. Tried before a line is cut into sentences. */
const lines: [RegExp, Wide, Wide][] = [
  [p(`Step ${N} of ${N}\\. (.+?)(?: \\(${N} minutes?(?:\\. ([^()]+))?\\))?`), (m, h, step) => `Étape ${m[1]} sur ${m[2]}. ${step(m[3]!)}${m[4] ? ` (${minF(m[4])}${m[5] ? `. ${h.all(m[5])}` : ''})` : ''}`, (m, h, step) => `خطوة ${m[1]} من ${m[2]}. ${step(m[3]!)}${m[4] ? ` (${minA(m[4])}${m[5] ? `. ${h.all(m[5])}` : ''})` : ''}`],
  [p(`${N}\\. (.+)`), (m, _, step) => `${m[1]}. ${step(m[2]!)}`, (m, _, step) => `${m[1]}. ${step(m[2]!)}`],
  // The line about a dish is only there in English, so the answer does without it.
  [p(`([^.:]+), ${N} minutes?\\.(?: .+)?`), (m, h) => `${h.all(m[1]!)}, ${minF(m[2]!)}.`, (m, h) => `${h.all(m[1]!)}، ${minA(m[2]!)}.`],
  [p(`([^.:]+), ${N} minutes?:`), (m, h) => `${h.all(m[1]!)}, ${minF(m[2]!)} :`, (m, h) => `${h.all(m[1]!)}، ${minA(m[2]!)}:`],
  [p(`Here (?:is one|are ${N})((?: [\\w-]+(?: of shellfish)?)*?) dish(?:es)?(?: with (.+?))?(?: without (?:any )?(.+?)(?:, because of (.+?))?)?(?: in ${N} minutes or less)?([.:])(?: (.+))?`),
    (m, h) => `${m[1] ? `Voici ${m[1]} plats` : 'Voici un plat'}${kinds(m[2]!, h, false)}${m[3] ? ` avec ${F(m[3], h)}` : ''}${m[4] ? `${m[3] ? ',' : ''} sans ${F(m[4], h)}` : ''}${m[5] ? ` (à cause de : ${F(m[5], h)})` : ''}${m[6] ? `, en ${minF(m[6])} maximum` : ''}${m[7] === ':' ? ' :' : '.'}${m[8] ? ` ${h.all(m[8])}` : ''}`,
    (m, h) => `${m[1] ? `إليك ${m[1]} أطباق` : 'إليك طبقًا'}${kinds(m[2]!, h, true)}${m[3] ? ` مع ${A(m[3], h)}` : ''}${m[4] ? ` بدون ${A(m[4], h)}` : ''}${m[5] ? ` (بسبب ${A(m[5], h)})` : ''}${m[6] ? ` خلال ${minA(m[6])} أو أقل` : ''}${m[7]}${m[8] ? ` ${h.all(m[8])}` : ''}`],
  [p(`I found nothing((?: [\\w-]+(?: of shellfish)?)*?)(?: with (.+?))?(?: without (?:any )?(.+?)(?:, because of (.+?))?)?(?: in ${N} minutes or less)? that fits your kitchen and preferences\\.`),
    (m, h) => `Je n’ai rien trouvé qui convienne à votre cuisine et à vos préférences${[kinds(m[1]!, h, false).replace(/^ :? ?/, ''), m[2] && `avec ${F(m[2], h)}`, m[3] && `sans ${F(m[3], h)}`, m[5] && `en ${minF(m[5])} maximum`].filter(Boolean).map((x, i) => `${i ? ', ' : ' : '}${x}`).join('')}.`,
    (m, h) => `لم أجد شيئًا يناسب مطبخك وتفضيلاتك${[kinds(m[1]!, h, true).replace(/^ :? ?/, ''), m[2] && `مع ${A(m[2], h)}`, m[3] && `بدون ${A(m[3], h)}`, m[5] && `خلال ${minA(m[5])}`].filter(Boolean).map((x, i) => `${i ? '، ' : ': '}${x}`).join('')}.`],
  [p(`${N} minutes?, (?:((?!with ).+ instead of .+?)(?:, (?=missing )|$))?(?:missing (.+)|with (.+ instead of .+)|you have everything)?`),
    (m, h) => `${minF(m[1]!)}, ${[m[2] && SF(m[2], h), m[3] && `il manque : ${F(m[3], h)}`, m[4] && `avec ${SF(m[4], h)}`].filter(Boolean).join(', ') || 'vous avez tout'}`,
    (m, h) => `${minA(m[1]!)}، ${[m[2] && SA(m[2], h), m[3] && `ينقص: ${A(m[3], h)}`, m[4] && `مع ${SA(m[4], h)}`].filter(Boolean).join('، ') || 'لديك كل شيء'}`],
  [p('Uses (.+?)(?:, missing (.+))?'), (m, h) => `Utilise : ${F(m[1]!, h)}${m[2] ? `. Il manque : ${F(m[2], h)}` : ''}`, (m, h) => `يستخدم ${A(m[1]!, h)}${m[2] ? `، وينقص: ${A(m[2], h)}` : ''}`],
  [p('• (.+?)( \\(not in your kitchen\\))'), (m, h) => `• ${h.all(m[1]!)} (pas dans votre cuisine)`, (m, h) => `• ${h.all(m[1]!)} (ليس في مطبخك)`],
  [p('(.+ stays below 63 °C.+)'), (m, h) => h.all(m[1]!), (m, h) => h.all(m[1]!)],
  [p('• ([^.:]+): use (?!soon|today|by )(.+)'), (m, h) => `• ${h.all(m[1]!)} : ${F(m[2]!, h)} à la place`, (m, h) => `• ${h.all(m[1]!)}: استخدم ${A(m[2]!, h)}`],
  [p('• ([^.:]+): leave out'), (m, h) => `• ${h.all(m[1]!)} : à laisser de côté`, (m, h) => `• ${h.all(m[1]!)}: اتركه`],
  [p('• ([^.:]+): (.+)'), (m, h) => `• ${h.all(m[1]!)} : ${m[2]!.startsWith('past') ? h.all(m[2]!) : h.all(cap(m[2]!)).toLowerCase()}`, (m, h) => `• ${h.all(m[1]!)}: ${m[2]!.startsWith('past') ? h.all(m[2]!) : h.all(cap(m[2]!))}`],
];
/** " vegan Italian". */
function kinds(t: string, h: Help, arabic: boolean): string {
  const found = [...t.matchAll(/ (free of shellfish|Middle Eastern|East Asian|[\w-]+)/g)].map((m) => h.all(m[1]!));
  return found.length ? (arabic ? ` (${found.join('، ')})` : ` (${found.join(', ').toLowerCase()})`) : '';
}

const sentences: [RegExp, Say, Say][] = [
  // Timers
  [p('Timer set for ([^,]+), for step (\\d+)\\.'), (m, h) => `Minuteur réglé sur ${h.all(m[1]!)}, pour l’étape ${m[2]}.`, (m, h) => `ضُبط المؤقت على ${h.all(m[1]!)} للخطوة ${m[2]}.`],
  [p('Timer set for ([^,]+)\\.'), (m, h) => `Minuteur réglé sur ${h.all(m[1]!)}.`, (m, h) => `ضُبط المؤقت على ${h.all(m[1]!)}.`],
  [p('The timer for step (\\d+) is already running\\.'), (m) => `Le minuteur de l’étape ${m[1]} tourne déjà.`, (m) => `مؤقت الخطوة ${m[1]} يعمل بالفعل.`],
  [p('(\\d[\\d a-z]*) added\\.'), (m, h) => `${h.all(m[1]!)} de plus.`, (m, h) => `أُضيف: ${h.all(m[1]!)}.`],
  [p('(\\d+ (?:h|min|s|minutes?)(?: \\d+ (?:min|s))*) left(\\.?)'), (m, h) => `encore ${h.all(m[1]!)}${m[2]}`.replace(/^e/, m[2] ? 'E' : 'e'), (m, h) => `بقي ${h.all(m[1]!)}${m[2]}`],
  [p('time’s up'), () => 'c’est l’heure', () => 'انتهى الوقت'],
  [p('Your (.+) timer: (.+)'), (m, h) => `Votre minuteur de ${h.all(m[1]!)} : ${h.all(m[2]!)}`, (m, h) => `مؤقت ${h.all(m[1]!)}: ${h.all(m[2]!)}`],
  [p('Step (\\d+): (.+ left|time’s up)'), (m, h) => `Étape ${m[1]} : ${h.all(m[2]!)}`, (m, h) => `خطوة ${m[1]}: ${h.all(m[2]!)}`],
  [p('(\\d+) seconds?'), (m) => `${m[1]} secondes`, (m) => count(m[1]!, ['ثانية واحدة', 'ثانيتان', 'ثوانٍ', 'ثانية'])],
  [p('Stop the step (\\d+) timer'), (m) => `Arrête le minuteur de l’étape ${m[1]}`, (m) => `أوقف مؤقت الخطوة ${m[1]}`], [p('Stop the (.+) timer'), (m, h) => `Arrête le minuteur de ${h.all(m[1]!)}`, (m, h) => `أوقف مؤقت ${h.all(m[1]!)}`],
  [p('Add (.+) to step (\\d+)'), (m, h) => `Ajoute ${h.all(m[1]!)} à l’étape ${m[2]}`, (m, h) => `أضف ${h.all(m[1]!)} إلى الخطوة ${m[2]}`], [p('Add (.+) to the (.+) timer'), (m, h) => `Ajoute ${h.all(m[1]!)} au minuteur de ${h.all(m[2]!)}`, (m, h) => `أضف ${h.all(m[1]!)} إلى مؤقت ${h.all(m[2]!)}`],
  [p('Set a timer for (.+)'), (m, h) => `Mets un minuteur de ${h.all(m[1]!)}`, (m, h) => `اضبط مؤقت ${h.all(m[1]!)}`],
  // Swaps
  [p('What can I use instead of (.+)\\?'), (m, h) => `Par quoi remplacer : ${F(m[1]!, h)} ?`, (m, h) => `ماذا أستخدم بدل ${A(m[1]!, h)}؟`], [p('What can I cook without (.+)\\?'), (m, h) => `Que cuisiner sans ${F(m[1]!, h)} ?`, (m, h) => `ماذا أطبخ بدون ${A(m[1]!, h)}؟`], [p('What can I cook with (.+)\\?'), (m, h) => `Que cuisiner avec ${F(m[1]!, h)} ?`, (m, h) => `ماذا أطبخ مع ${A(m[1]!, h)}؟`],
  [p('Instead of (.+?)(?: in ([^:]+))?:'), (m, h) => `Au lieu ${de(F(m[1]!, h))}${m[2] ? `, dans « ${h.all(m[2])} »` : ''} :`, (m, h) => `بدل ${A(m[1]!, h)}${m[2] ? ` في ${h.all(m[2])}` : ''}:`],
  [p('(.+) \\(you have it\\)\\.'), (m, h) => `${cap(F(m[1]!, h))} (vous l’avez).`, (m, h) => `${A(m[1]!, h)} (لديك).`],
  [p('I don’t know a good swap for (.+?)(?: in ([A-Z][^.]+))?\\.'), (m, h) => `Je ne connais pas de bon remplacement pour : ${F(m[1]!, h)}${m[2] ? ` (${h.all(m[2])})` : ''}.`, (m, h) => `لا أعرف بديلًا جيدًا عن ${A(m[1]!, h)}${m[2] ? ` في ${h.all(m[2])}` : ''}.`],
  [p('(.+) (?:is|are) optional(?: in ([^.]+))?\\.'), (m, h) => `Facultatif : ${F(m[1]!, h)}.`, (m, h) => `${A(m[1]!, h)}: اختياري.`],
  [p('Use (?!soon|today|by )(.+)'), (m, h) => `Utiliser : ${F(m[1]!, h)}`, (m, h) => `استخدم ${A(m[1]!, h)}`],
  [p('Something without (.+)'), (m, h) => `Un plat sans ${F(m[1]!, h)}`, (m, h) => `طبق بدون ${A(m[1]!, h)}`], [p('Only without (.+)'), (m, h) => `Seulement sans ${F(m[1]!, h)}`, (m, h) => `فقط بدون ${A(m[1]!, h)}`],
  // Without something, and what is in it
  [p('(.+) without ([^:]+):'), (m, h) => `${h.all(m[1]!)}, sans ${F(m[2]!, h)} :`, (m, h) => `${h.all(m[1]!)} بدون ${A(m[2]!, h)}:`],
  [p('(.+) has no pork or alcohol\\.'), (m, h) => `Sans porc ni alcool : ${F(m[1]!, h)}.`, (m, h) => `${A(m[1]!, h)}: بلا لحم خنزير أو كحول.`],
  [p('(.+) has no (.+) in its ingredients\\.'), (m, h) => `Les ingrédients de « ${h.all(m[1]!)} » sont sans ${F(m[2]!, h)}.`, (m, h) => `مكوّنات ${h.all(m[1]!)} خالية من ${A(m[2]!, h)}.`],
  [p('Nothing else in (.+) has (.+), but I can’t check (.+), so read the label first\\.'), (m, h) => `Rien d’autre dans « ${h.all(m[1]!)} » ne contient : ${F(m[2]!, h)}. Mais je ne peux pas vérifier : ${F(m[3]!, h)}. Lisez d’abord l’étiquette.`, (m, h) => `لا شيء آخر في ${h.all(m[1]!)} يحتوي على ${A(m[2]!, h)}، لكن لا أستطيع التحقق من ${A(m[3]!, h)}، فاقرأ الملصق أولًا.`],
  [p('I can’t check (.+), so read the label first\\.'), (m, h) => `Je ne peux pas vérifier : ${F(m[1]!, h)}. Lisez d’abord l’étiquette.`, (m, h) => `لا أستطيع التحقق من ${A(m[1]!, h)}، فاقرأ الملصق أولًا.`],
  [p('I can’t check for “(.+)”, so I won’t guess which dishes are safe\\.'), (m) => `Je ne peux pas vérifier « ${m[1]} », donc je ne devinerai pas quels plats sont sûrs.`, (m) => `لا أستطيع التحقق من “${m[1]}”، لذلك لن أخمّن أي الأطباق آمن.`],
  [p('I can’t check (.+) for (.+)\\.'), (m, h) => `Je ne peux pas vérifier : ${F(m[1]!, h)} (${F(m[2]!, h)}).`, (m, h) => `لا أستطيع التحقق من ${A(m[1]!, h)} بخصوص ${A(m[2]!, h)}.`],
  [p('I found no (.+) in the other ingredients\\.'), (m, h) => `Les autres ingrédients sont sans ${F(m[1]!, h)}.`, (m, h) => `لم أجد ${A(m[1]!, h)} في المكوّنات الأخرى.`],
  [p('([^:]+): [Cc]ontains (.+?)(?:, which you don’t eat)?\\.'), (m, h) => `« ${h.all(m[1]!)} » contient : ${F(m[2]!, h)}.`, (m, h) => `${h.all(m[1]!)} يحتوي على ${A(m[2]!, h)}.`],
  [p('Yes, (.+?) contains? ([^:]+)(?:: (.+))?\\.'), (m, h) => `Oui. « ${F(m[1]!, h)} » contient : ${F(m[2]!, h)}${m[3] ? ` (${F(m[3], h)})` : ''}.`, (m, h) => `نعم، ${A(m[1]!, h)} يحتوي على ${A(m[2]!, h)}${m[3] ? ` (${A(m[3], h)})` : ''}.`],
  [p('([^:]+?) contains? ([^:]+)\\.'), (m, h) => `${cap(F(m[1]!, h))} : contient ${F(m[2]!, h)}.`, (m, h) => `${A(m[1]!, h)}: يحتوي على ${A(m[2]!, h)}.`],
  [p('No, I found no (.+) in (the ingredients of )?(.+)\\.'), (m, h) => `Non, pas trouvé : ${F(m[1]!, h)}, dans « ${F(m[3]!, h)} ».`, (m, h) => `لا، لم أجد ${A(m[1]!, h)} في ${A(m[3]!, h)}.`],
  [p('No ingredient in the app contains (.+)\\.'), (m, h) => `Aucun ingrédient de l’app ne contient : ${F(m[1]!, h)}.`, (m, h) => `لا مكوّن في التطبيق يحتوي على ${A(m[1]!, h)}.`],
  [p('Dishes with (.+) as written: (.+)\\.'), (m, h) => `Plats qui en contiennent (${F(m[1]!, h)}) : ${F(m[2]!, h)}.`, (m, h) => `أطباق فيها ${A(m[1]!, h)} حسب الوصفة: ${A(m[2]!, h)}.`],
  [p('No, (.+?) (?:is|are) not ([^,]+?)(?:, because of (.+))?\\.'), (m, h) => `Non. « ${F(m[1]!, h)} » n’est pas ${diet(m[2]!, h)}${m[3] ? `, à cause de : ${F(m[3], h)}` : ''}.`, (m, h) => `لا، ${A(m[1]!, h)} ليس ${diet(m[2]!, h)}${m[3] ? ` بسبب ${A(m[3], h)}` : ''}.`],
  [p('Yes, (.+?) (?:is|are) ([^,]+?)\\.'), (m, h) => `Oui. « ${F(m[1]!, h)} » est ${diet(m[2]!, h)}.`, (m, h) => `نعم، ${A(m[1]!, h)} ${diet(m[2]!, h)}.`],
  [p('As far as I can tell, (.+?) (?:is|are) ([^,]+?), but I can’t check (.+)\\.'), (m, h) => `Autant que je sache, « ${F(m[1]!, h)} » est ${diet(m[2]!, h)}, mais je ne peux pas vérifier : ${F(m[3]!, h)}.`, (m, h) => `على حد علمي ${A(m[1]!, h)} ${diet(m[2]!, h)}، لكن لا أستطيع التحقق من ${A(m[3]!, h)}.`],
  // The kitchen
  [p('You have everything for (.+?)(?:, with (.+))?\\.'), (m, h) => `Vous avez tout pour « ${h.all(m[1]!)} »${m[2] ? `, avec ${SF(m[2], h)}` : ''}.`, (m, h) => `لديك كل شيء لتحضير ${h.all(m[1]!)}${m[2] ? `، مع ${SA(m[2], h)}` : ''}.`],
  [p(`For (.+) \\(${N} servings?\\) you still need (.+)\\.`), (m, h) => `Pour « ${h.all(m[1]!)} » (${h.all(`${m[2]} servings`)}), il manque : ${F(m[3]!, h)}.`, (m, h) => `لتحضير ${h.all(m[1]!)} (${h.all(`${m[2]} servings`)}) ينقصك: ${A(m[3]!, h)}.`],
  [p(`For ${N} people`), (m) => `Pour ${m[1]} personnes`, (m) => `لـ ${count(m[1]!, PEOPLE)}`],
  [p('You have (.+)\\.'), (m, h) => `Vous avez : ${F(m[1]!, h)}.`, (m, h) => `لديك: ${A(m[1]!, h)}.`],
  [p('Add (.+) to your kitchen\\?'), (m, h) => `Ajouter à votre cuisine : ${F(m[1]!, h)} ?`, (m, h) => `أضيف ${A(m[1]!, h)} إلى مطبخك؟`], [p('Take (.+) out of your kitchen\\?'), (m, h) => `Retirer de votre cuisine : ${F(m[1]!, h)} ?`, (m, h) => `أزيل ${A(m[1]!, h)} من مطبخك؟`],
  [p('(.+) (?:is|are) already in your kitchen\\.'), (m, h) => `Déjà dans votre cuisine : ${F(m[1]!, h)}.`, (m, h) => `موجود في مطبخك: ${A(m[1]!, h)}.`], [p('(.+) (?:isn’t|aren’t) in your kitchen\\.'), (m, h) => `Pas dans votre cuisine : ${F(m[1]!, h)}.`, (m, h) => `ليس في مطبخك: ${A(m[1]!, h)}.`],
  [p('Add (?!an? )(.+) to taste\\.'), (m, h) => `À ajouter selon le goût : ${F(m[1]!, h)}.`, (m, h) => `أضف ${A(m[1]!, h)} حسب الذوق.`], [p('Add (?!an? )([^.]+)'), (m, h) => `Ajouter : ${F(m[1]!, h)}`, (m, h) => `أضف ${A(m[1]!, h)}`], [p('Remove ([^.]+)'), (m, h) => `Retirer : ${F(m[1]!, h)}`, (m, h) => `أزل ${A(m[1]!, h)}`],
  [p('([^:]+): (in|not in) your kitchen(?:, about (\\d+) g each)?(?:, ready when (.+))?\\.'), (m, h) => `${h.all(m[1]!)} : ${m[2] === 'in' ? 'dans votre cuisine' : 'pas dans votre cuisine'}${m[3] ? `, environ ${m[3]} g pièce` : ''}${m[4] ? `. Signe de cuisson : ${h.all(m[4])}` : ''}.`, (m, h) => `${h.all(m[1]!)}: ${m[2] === 'in' ? 'في مطبخك' : 'ليس في مطبخك'}${m[3] ? `، نحو ${m[3]} غ للحبة` : ''}${m[4] ? `. علامة النضج: ${h.all(m[4])}` : ''}.`],
  // Amounts and times
  [p(`(.+) for ${N}:`), (m, h) => `${h.all(m[1]!)}, pour ${m[2]} :`, (m, h) => `${h.all(m[1]!)} لـ ${count(m[2]!, PEOPLE)}:`], [p(`(.+) for ${N}: (.+)\\.`), (m, h) => `${h.all(m[1]!)}, pour ${m[2]} : ${h.all(m[3]!)}.`, (m, h) => `${h.all(m[1]!)} لـ ${count(m[2]!, PEOPLE)}: ${h.all(m[3]!)}.`],
  [p('(.+) doesn’t use (.+)\\.'), (m, h) => `« ${h.all(m[1]!)} » n’utilise pas : ${F(m[2]!, h)}.`, (m, h) => `${h.all(m[1]!)} لا يستخدم ${A(m[2]!, h)}.`],
  [p(`([^:]+): about ${N} minutes?\\.`), (m, h) => `${h.all(m[1]!)} : environ ${minF(m[2]!)}.`, (m, h) => `${h.all(m[1]!)}: نحو ${minA(m[2]!)}.`],
  [p(`(.+?)(?: \\((.+)\\))? usually takes? about ${N} minutes?\\.`), (m, h) => `${h.all(m[1]!)}${m[2] ? ` (${h.all(m[2])})` : ''} : environ ${minF(m[3]!)} en général.`, (m, h) => `${h.all(m[1]!)}${m[2] ? ` (${h.all(m[2])})` : ''}: نحو ${minA(m[3]!)} عادةً.`],
  [p('Look for: (.+)\\.'), (m, h) => `Signe de cuisson : ${h.all(m[1]!)}.`, (m, h) => `علامة النضج: ${h.all(m[1]!)}.`], [p('(.+) (?:is|are) ready when (.+)\\.'), (m, h) => `${h.all(m[1]!)} : prêt une fois ${h.all(m[2]!)}.`, (m, h) => `${h.all(m[1]!)}، علامة النضج: ${h.all(m[2]!)}.`],
  [p('I don’t have a cooking time for (.+)\\.'), (m, h) => `Je n’ai pas de temps de cuisson pour : ${F(m[1]!, h)}.`, (m, h) => `ليس لدي وقت طهي لـ: ${A(m[1]!, h)}.`], [p('Open a dish that uses (?:it|them) and follow its timer\\.'), () => 'Ouvrez un plat qui en contient et suivez son minuteur.', () => 'افتح طبقًا يستخدمه واتبع مؤقته.'],
  [p('I don’t have a weight for (.+)\\.'), (m, h) => `Je n’ai pas de poids pour : ${F(m[1]!, h)}.`, (m, h) => `ليس لدي وزن لـ: ${A(m[1]!, h)}.`],
  [p('(\\d+) °([CF]) is about (\\d+) °([CF])\\.'), (m) => `${m[1]} °${m[2]} correspond à environ ${m[3]} °${m[4]}.`, (m) => `${m[1]} °${m[2] === 'C' ? 'م' : 'ف'} تساوي نحو ${m[3]} °${m[4] === 'C' ? 'م' : 'ف'}.`],
  [p(`(${QTY} (?:${UNITS}))(?: of (.+))? is (about )?(${QTY} (?:${UNITS}))\\.`), (m, h) => `${measure(m[1]!, FU, 'moins de ')}${m[2] ? ` ${de(h.all(m[2]))}` : ''} = ${m[3] ? 'environ ' : ''}${measure(m[4]!, FU, 'moins de ')}.`, (m, h) => `${measure(m[1]!, AU, 'أقل من ')}${m[2] ? ` ${h.all(m[2])}` : ''} = ${m[3] ? 'نحو ' : ''}${measure(m[4]!, AU, 'أقل من ')}.`],
  // Steps and the mood game
  [p('(.+) has (\\d+) steps, so that was the last one\\.'), (m, h) => `« ${h.all(m[1]!)} » a ${m[2]} étapes, c’était donc la dernière.`, (m, h) => `${h.all(m[1]!)}: كانت هذه الخطوة الأخيرة من ${m[2]}.`],
  [p('(?:Then )?I’m guessing (.+)\\.'), (m, h) => `Je dirais : ${h.all(m[1]!)}.`, (m, h) => `تخميني: ${h.all(m[1]!)}.`], [p('You wanted (.+)\\.'), (m, h) => `Vous vouliez ${wish(m[1]!, h, ' et ', ', ')}.`, (m, h) => `أردت ${wish(m[1]!, h, ' و', ' و')}.`], [p('(.+) it is\\.'), (m, h) => `Va pour : ${h.all(m[1]!)}.`, (m, h) => `إذًا ${h.all(m[1]!)}.`],
  // Steak
  [p('For ([^,]+), cook a 2\\.5 cm steak about (\\d+) minutes on each side over high heat\\.'), (m, h) => `« ${h.all(cap(m[1]!))} » : cuisez un steak de 2,5 cm environ ${m[2]} minutes par côté, à feu vif.`, (m, h) => `${h.all(cap(m[1]!))}: اطهُ شريحة بسماكة 2.5 سم نحو ${minA(m[2]!)} لكل جهة على نار عالية.`],
  [p('Take it off at (\\d+) °C in the middle and rest it 5 minutes, which brings it to about (\\d+) °C\\.'), (m) => `Retirez-le à ${m[1]} °C au centre et laissez-le reposer 5 minutes : il atteindra environ ${m[2]} °C.`, (m) => `ارفعها حين يبلغ الوسط ${m[1]} °م واتركها ترتاح 5 دقائق لتصل إلى نحو ${m[2]} °م.`],
  [p('It should be (.+)\\.'), (m, h) => `Il doit être ${h.all(m[1]!)}.`, (m, h) => `يجب أن يكون ${h.all(m[1]!)}.`], [p('Steak, (.+)'), (m, h) => `Steak, ${h.all(cap(m[1]!)).toLowerCase()}`, (m, h) => `ستيك، ${h.all(cap(m[1]!))}`],
];
const diet = (t: string, h: Help) => { const known = h.all(t); return known !== t || !t.endsWith('-free') ? known : t; };
/** "something cheesy or creamy and some heat": "or" belongs to the wish. */
const wish = (t: string, h: Help, and: string, comma: string) => { const parts = t.split(/, | and /).map((x) => h.all(x)); return parts.length < 2 ? parts[0]! : `${parts.slice(0, -1).join(comma)}${and}${parts.at(-1)}`; };

/** `known` is another source for a line of the recipe itself, such as a translation made on the phone. */
type Known = (text: string) => string | undefined;
export function helperVoice(lang: Lang, missed?: (text: string) => void): (text: string, known?: Known) => string {
  if (lang === 'en') return (t) => t;
  const at = lang === 'fr' ? 1 : 2;
  const phrases = Object.fromEntries(fixed.map((r) => [r[0], r[at]]));
  const pick = (list: [RegExp, Say, Say][]): Extra['patterns'] => list.map((r) => [r[0], r[at]]);
  const join = lang === 'fr' ? F : A;
  const look = finder(lang, { phrases, patterns: pick(sentences) });
  const wide = lines.map((r): [RegExp, Wide] => [r[0], r[at]]);
  /** "60 ml milk and 11 g butter.": nothing but foods and amounts, every one of them known. */
  const foods = (s: string, h: Help): string | undefined => {
    const m = /^([^.:?!“]+)\.$/.exec(s);
    if (!m || / (?:is|added|left)\b/.test(s) || !pieces(m[1]!).every((x) => look(x) !== undefined)) return undefined;
    return `${lang === 'fr' ? cap(join(m[1]!, h)) : join(m[1]!, h)}.`;
  };
  return (text, known) => {
    /** A part of a line: known as it is, or cut into sentences that are. */
    const part = (t: string): string => {
      const whole = known?.(t) ?? phrases[t];
      if (whole !== undefined) return whole;
      const list = t.split(/(?<=[.?!])\s+(?=[\p{Lu}\d“])/u);
      const out: string[] = [];
      for (let i = 0; i < list.length;) {
        // Advice is often two sentences, and known as one.
        let n = list.length - i;
        while (n > 1 && phrases[list.slice(i, i + n).join(' ')] === undefined) n -= 1;
        const s = list.slice(i, i + n).join(' ');
        const found = phrases[s] ?? (/^\d/.test(s) ? foods(s, help) ?? look(s) : look(s) ?? foods(s, help));
        if (found === undefined && /\p{L}{2}/u.test(s)) missed?.(list.length > 1 && !out.length && look(list[1]!) === undefined ? t : s);
        out.push(found ?? own(s));
        i += n;
      }
      return out.join(' ');
    };
    // Marked, so that it keeps its own direction inside an Arabic line.
    const own = (t: string) => (lang === 'ar' && !/^\P{L}*\p{Script=Arabic}/u.test(t) ? `\u2066${t}\u2069` : t);
    const step = (t: string) => known?.(t) ?? own(t);
    const help: Help = { food: (n) => look(n) ?? n, list: (n) => look(n) ?? n, all: (n) => look(n) ?? part(n) };
    return text.split('\n').map((line) => {
      if (!line.trim()) return line;
      if (phrases[line] !== undefined) return phrases[line]!;
      for (const [re, say] of wide) { const m = re.exec(line); if (m) return say(m.map((x) => x ?? ''), help, step); }
      return line.startsWith('• ') ? `• ${part(line.slice(2))}` : part(line);
    }).join('\n');
  };
}

const voices = new Map<Lang, ReturnType<typeof helperVoice>>();
/** An answer, a button or a question of the helper in the language of the app. */
export function inWords(text: string, known?: Known): string {
  const lang = language();
  if (!voices.has(lang)) voices.set(lang, helperVoice(lang));
  return voices.get(lang)!(text, known);
}
