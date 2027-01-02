import { ingredients as english } from './ingredients.ts';
import type { Ingredient } from './types.ts';

/** The app's foods in French and Arabic. They are shown, and they are found when someone types or pastes them. */
export interface FoodName { name: string; one: string; many: string; /** Arabic only: what one of it is called, "رأس" for a cabbage. */ piece?: string }

/** "singular|plural" or one word for both. The kitchen shows the plural for what comes in numbers. */
const FR = `onion oignon|oignons;garlic ail;tomato tomate|tomates;potato pomme de terre|pommes de terre;carrot carotte|carottes;bell_pepper poivron|poivrons;mushroom champignon|champignons;spinach épinards;zucchini courgette|courgettes;broccoli brocoli|brocolis;eggplant aubergine|aubergines;leek poireau|poireaux;cucumber concombre|concombres;ginger gingembre
lemon citron|citrons;lime citron vert|citrons verts;banana banane|bananes;apple pomme|pommes;parsley persil;cilantro coriandre;basil basilic;chicken poulet;beef bœuf haché;turkey_bacon bacon de dinde;salmon pavé de saumon|pavés de saumon;smoked_salmon saumon fumé;tuna thon en boîte;shrimp crevette|crevettes;egg œuf|œufs;tofu tofu ferme;chickpeas pois chiches;lentils lentilles corail;beans haricots noirs
milk lait;butter beurre;cream crème;yogurt yaourt nature;cheddar cheddar;parmesan parmesan;feta feta;rice riz;pasta pâtes;noodles nouilles de blé;bread pain;tortillas tortilla de maïs|tortillas de maïs;flour farine;oats flocons d’avoine;canned_tomatoes tomates en conserve;tomato_paste concentré de tomate;coconut_milk lait de coco;stock bouillon de légumes;soy_sauce sauce soja;peanut_butter beurre de cacahuète
vinegar vinaigre;honey miel;sugar sucre;cornstarch fécule de maïs;baking_powder levure chimique;sesame_oil huile de sésame;chili_oil huile pimentée;bagel_seasoning mélange à bagel;oil huile d’olive;salt sel;pepper poivre noir;cumin cumin;paprika paprika;curry_powder curry en poudre;cinnamon cannelle;oregano origan
cherry_tomatoes tomate cerise|tomates cerises;spring_onion oignon nouveau|oignons nouveaux;chili piment frais|piments frais;cabbage chou;lettuce laitue|laitues;cauliflower chou-fleur|choux-fleurs;green_beans haricots verts;peas petits pois;sweetcorn maïs doux;sweet_potato patate douce|patates douces;pumpkin potiron ou courge;okra gombo;celery branche de céleri|branches de céleri;beetroot betterave cuite|betteraves cuites;avocado avocat|avocats;arugula roquette
orange orange|oranges;strawberry fraise|fraises;mango mangue|mangues;dates datte|dattes;mint menthe;dill aneth;thyme thym;rosemary romarin;lamb agneau haché;steak steak de bœuf|steaks de bœuf;white_fish filet de poisson blanc|filets de poisson blanc;white_beans haricots blancs;brown_lentils lentilles brunes ou vertes;fava_beans fèves
mozzarella mozzarella;ricotta ricotta;cream_cheese fromage frais;halloumi halloumi;couscous couscous;bulgur boulgour;quinoa quinoa;pita pain pita|pains pita;tahini tahini;harissa harissa;mustard moutarde;mayonnaise mayonnaise;olives olives;almonds amandes;walnuts noix;sesame_seeds graines de sésame;chocolate chocolat noir;cocoa cacao en poudre;vanilla_sugar sucre vanillé;brown_sugar cassonade;raisins raisins secs;yeast levure boulangère;baking_soda bicarbonate de soude
turmeric curcuma;ground_coriander coriandre moulue;garam_masala garam masala;chili_flakes flocons de piment;zaatar za’atar;cardamom cardamome moulue
garlic_powder ail en poudre;onion_powder oignon en poudre;cayenne piment de Cayenne;bay_leaf feuille de laurier|feuilles de laurier;vanilla extrait de vanille;icing_sugar sucre glace;breadcrumbs chapelure;chicken_stock bouillon de poulet;beef_stock bouillon de bœuf;pesto pesto au basilic;ketchup ketchup;hot_sauce sauce piquante;maple_syrup sirop d’érable;coconut_oil huile de coco;gnocchi gnocchis;pistachios pistaches;coconut noix de coco râpée;semolina semoule fine;sour_cream crème aigre;burrata burrata;shallot échalote|échalotes;kale chou kale;molokhia corète;pomegranate grenade|grenades`;

/** "name", or "name|what one of it is called", and after "=" other words people use for it. */
const AR = `onion بصل=بصلة;garlic ثوم;tomato طماطم=بندورة,حبة طماطم,قوطة;potato بطاطس=بطاطا;carrot جزر=جزرة;bell_pepper فلفل حلو=فليفلة,فلفل رومي,فلفل ألوان;mushroom فطر=مشروم,عيش الغراب,شامبنيون;spinach سبانخ;zucchini كوسا=كوسة;broccoli بروكلي|رأس=بروكولي;eggplant باذنجان=بيتنجان;leek كراث=بوارو;cucumber خيار=خيارة;ginger زنجبيل=جنزبيل
lemon ليمون=ليمونة,حامض,عصير ليمون;lime ليمون أخضر=لايم;banana موز=موزة;apple تفاح=تفاحة;parsley بقدونس=معدنوس;cilantro كزبرة خضراء=كزبرة;basil ريحان=حبق;chicken دجاج|قطعة=فراخ,صدر دجاج,صدور دجاج;beef لحم بقري مفروم=لحم مفروم,لحمة مفرومة;turkey_bacon بيكون الديك الرومي|شريحة;salmon فيليه سلمون|قطعة=سلمون,سالمون;smoked_salmon سلمون مدخن;tuna تونة معلبة=تونة,تونا;shrimp روبيان=جمبري,قريدس;egg بيض|بيضة=بيضة,بيضات;tofu توفو صلب=توفو;chickpeas حمص;lentils عدس أحمر=عدس;beans فاصوليا سوداء
milk حليب=لبن حليب;butter زبدة;cream كريمة=كريمة طبخ,قشطة;yogurt زبادي=لبن زبادي,لبن رائب;cheddar جبن شيدر=شيدر;parmesan جبن بارميزان=بارميزان;feta جبن فيتا=فيتا;rice أرز=رز;pasta معكرونة=مكرونة,باستا,سباغيتي;noodles نودلز القمح=نودلز;bread خبز=عيش;tortillas تورتيلا الذرة|رغيف=تورتيلا;flour دقيق=طحين;oats شوفان;canned_tomatoes طماطم معلبة;tomato_paste معجون طماطم=صلصة طماطم مركزة;coconut_milk حليب جوز الهند;stock مرق خضار=مرق,مرقة;soy_sauce صلصة الصويا=صويا صوص;peanut_butter زبدة الفول السوداني
vinegar خل;honey عسل;sugar سكر;cornstarch نشا الذرة=نشا;baking_powder بيكنج بودر=باكينج بودر;sesame_oil زيت السمسم;chili_oil زيت الفلفل الحار;bagel_seasoning خلطة البيغل;oil زيت زيتون=زيت,زيت نباتي;salt ملح;pepper فلفل أسود;cumin كمون;paprika بابريكا;curry_powder كاري=بودرة كاري;cinnamon قرفة;oregano أوريغانو مجفف=أوريغانو,أوريجانو
cherry_tomatoes طماطم كرزية;spring_onion بصل أخضر|عود;chili فلفل حار طازج=فلفل حار,شطة;cabbage ملفوف|رأس=كرنب;lettuce خس|رأس;cauliflower قرنبيط|رأس=زهرة;green_beans فاصوليا خضراء=لوبيا خضراء;peas بازلاء=بسلة;sweetcorn ذرة حلوة=ذرة;sweet_potato بطاطا حلوة;pumpkin قرع أو يقطين=قرع,يقطين;okra بامية=باميا;celery كرفس|عود;beetroot شمندر مسلوق=شمندر,بنجر;avocado أفوكادو;arugula جرجير
orange برتقال=برتقالة;strawberry فراولة;mango مانجو=مانجا;dates تمر=بلح,تمور;mint نعناع;dill شبت;thyme زعتر بري;rosemary إكليل الجبل=روزماري;lamb لحم غنم مفروم=لحم غنم,لحم ضأن;steak ستيك لحم بقري|قطعة=ستيك,لحم بقري;white_fish فيليه سمك أبيض|قطعة=سمك أبيض,سمك فيليه;white_beans فاصوليا بيضاء;brown_lentils عدس بني أو أخضر=عدس بني,عدس أخضر,عدس بجبة;fava_beans فول=فول مدمس
mozzarella جبن موزاريلا=موزاريلا;ricotta جبن ريكوتا=ريكوتا;cream_cheese جبن كريمي;halloumi جبن حلوم=حلوم,حلومي;couscous كسكس=كسكسي;bulgur برغل;quinoa كينوا;pita خبز عربي|رغيف=خبز بلدي,خبز شامي;tahini طحينة=طحينية;harissa هريسة;mustard خردل=مسطردة;mayonnaise مايونيز;olives زيتون;almonds لوز;walnuts جوز=عين جمل;sesame_seeds بذور السمسم=سمسم;chocolate شوكولاتة داكنة=شوكولاتة;cocoa بودرة كاكاو=كاكاو;vanilla_sugar سكر فانيليا=فانيليا;brown_sugar سكر بني;raisins زبيب;yeast خميرة جافة=خميرة,خميرة فورية;baking_soda بيكربونات الصوديوم=بيكنج صودا,كربونات
turmeric كركم;ground_coriander كزبرة مطحونة=كزبرة ناشفة;garam_masala غارام ماسالا=جرام ماسالا;chili_flakes رقائق الفلفل الحار;zaatar زعتر;cardamom هيل مطحون=هيل,حبهان
garlic_powder ثوم بودرة=بودرة ثوم,مسحوق الثوم;onion_powder بصل بودرة=بودرة بصل,مسحوق البصل;cayenne فلفل كايين=شطة مطحونة,فلفل أحمر حار مطحون;bay_leaf ورق غار|ورقة=ورق لورا,ورق لوري;vanilla خلاصة الفانيليا=فانيليا,فانيلا;icing_sugar سكر بودرة=سكر ناعم;breadcrumbs بقسماط=فتات الخبز,كعك مطحون;chicken_stock مرق دجاج=شوربة دجاج,مرقة دجاج;beef_stock مرق لحم=مرقة لحم;pesto صلصة بيستو=بيستو;ketchup كاتشب=كتشب;hot_sauce صلصة حارة=صوص حار,سيراتشا;maple_syrup شراب القيقب;coconut_oil زيت جوز الهند;gnocchi نيوكي;pistachios فستق حلبي=فستق;coconut جوز هند مبشور=جوز الهند;semolina سميد ناعم=سميد,سميدة;sour_cream كريمة حامضة=ساور كريم;burrata جبن بوراتا=بوراتا;shallot كراث أندلسي|حبة=شالوت;kale كرنب أجعد=كيل;molokhia ملوخية;pomegranate رمان=رمانة,حب رمان`;

const entries = (t: string): [id: string, rest: string][] => t.split(/[;\n]/).map((e) => { const at = e.indexOf(' '); return [e.slice(0, at), e.slice(at + 1)]; });
const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const other: Record<string, string[]> = {};

export const foodNames: Record<'fr' | 'ar', Record<string, FoodName>> = {
  fr: Object.fromEntries(entries(FR).map(([id, t]) => {
    const [one, many = one] = t.split('|') as [string, string?];
    // "Concombre" like "Cucumber", and "Tomates" like "Tomatoes".
    const e = english.find((i) => i.id === id)!;
    (other[id] ??= []).push(one, many);
    return [id, { name: cap(e.name.toLowerCase() === e.one ? one : many), one, many }];
  })),
  ar: Object.fromEntries(entries(AR).map(([id, t]) => {
    const [first, more = ''] = t.split('=') as [string, string?];
    const [name, piece] = first.split('|') as [string, string?];
    (other[id] ??= []).push(name, ...more.split(',').filter(Boolean));
    return [id, { name, one: name, many: name, ...(piece ? { piece } : {}) }];
  })),
};

/** The same foods, which also answer to their French and Arabic names. */
export const withNames = (list: Ingredient[]): Ingredient[] => list.map((i) => ({ ...i, aliases: [...new Set([...(i.aliases ?? []), ...(other[i.id] ?? [])])] }));
