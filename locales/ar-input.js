// Included in the Arabic Worker only. Keep stored identifiers independent of language.
function arabicDigits(value) {
  return String(value).replace(/[٠-٩۰-۹]/g,c=>String(c.charCodeAt(0)-(c<='٩'?1632:1776))).replace(/٫/g,'.');
}
function arabicVacationText(value) {
  const months={'يناير':'january','فبراير':'february','مارس':'march','أبريل':'april','ابريل':'april','مايو':'may','يونيو':'june','يوليو':'july','أغسطس':'august','اغسطس':'august','سبتمبر':'september','أكتوبر':'october','اكتوبر':'october','نوفمبر':'november','ديسمبر':'december'};
  return arabicDigits(value).replace(/^(?:من)\s+/,'').replace(/(?:إلى|الى|حتى)/g,'to').replace(/[\u0621-\u064a]+/g,word=>months[word]||word);
}
const AR_WORKOUT_INPUT={'دفع':'push','سحب':'pull','أرجل':'legs','ارجل':'legs','ذراع':'arms','ذراعين':'arms','صدر':'chest','ظهر':'back','أكتاف':'shoulders','اكتاف':'shoulders','علوي':'upper','سفلي':'lower','كامل':'fullbody','كارديو':'cardio','بطن':'core','راحة':'rest'};
function arWorkoutLabel(value) {
  return {Push:'دفع',Pull:'سحب',Legs:'أرجل',Arms:'ذراعان',Chest:'صدر',Back:'ظهر',Shoulders:'أكتاف',Upper:'جزء علوي',Lower:'جزء سفلي','Full Body':'جسم كامل',Cardio:'كارديو',Core:'عضلات الجذع',Rest:'راحة'}[value] || value;
}
function arabicCommandInput(text) {
  // Normalize numbers only in explicit commands. Free chat and notes keep original text.
  if (/^\//.test(text)) return arabicDigits(text);
  return text;
}

function arSupplementInput(text) {
  const aliases={'كرياتين':'creatine','فيتامين د':'vit d','فيتامين دي':'vit d','مغنيسيوم':'mag','ماغنيسيوم':'mag','زنك':'zinc','أرجينين':'arginine','ارجينين':'arginine'};
  // Prefer the exact configured Arabic name; otherwise resolve an enabled alias.
  return Object.hasOwn(SUPP_ALIASES,normalizeSupplement(text)) ? text : (aliases[String(text).trim()] || text);
}
