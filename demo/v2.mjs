// Invented examples only. Dates are fixed to make screenshots reproducible.
export function sample(ar=false, day='2030-06-14') {
  const today='2030-06-14';
  const ib=[23,22.6,21.4,21.6,20.5,19.8,19].map((fat,i)=>{
    const weight=82-i*.75;
    return {date:['2029-12-20','2030-01-09','2030-02-21','2030-03-12','2030-04-23','2030-05-13',today][i],
      fat_mass_kg:fat,weight_kg:weight,fat_pct:+(fat/weight*100).toFixed(1),smm_kg:+(32+i*.12).toFixed(1)};
  });
  const meal=[
    ['08:10','Oats with berries','شوفان مع التوت',420,23,55,12],
    ['12:45','Salmon rice bowl','سلمون مع الأرز',640,47,68,20],
    ['16:15','Yogurt and almonds','زبادي ولوز',260,18,20,12],
  ].map(([time,en,arabic,calories,protein_g,carbs_g,fat_g])=>({date:today,time,description:ar?arabic:en,calories,protein_g,carbs_g,fat_g}));
  const days=Object.fromEntries([day,today,'2030-06-13'].map(d=>[d,{calories:2000,protein_min_g:120,fat_max_g:70}]));
  Object.assign(days[today],{fast:765,start:'19:25',end:'08:10'});
  const supplements=ar?['فيتامين د','كرياتين']:['Vitamin D','Creatine'];
  return {today,day,time:'16:30',timezone:'UTC',ib,days,meal:meal.filter(m=>m.date===day),
    totals:[{date:'2030-06-13',calories:1930,protein_g:115},{date:today,calories:1320,protein_g:88}],
    act:[{name:ar?'مشي سريع':'Brisk walk',date:today,duration_min:42,source:'Demo',active_calories:210}],
    tag:[],watch:[{date:today,source:'Demo',resting_hr:65,sleep_hours:7.5}],supp:[{date:today,name:supplements[0]}],
    supplements,vac:[],cheat:[],status:[],report:[],lab:[]};
}
export const review={current:{start:'2030-06-13',end:'2030-06-14',first_record:'2030-06-13',meal_days:2,kcal:1625,protein:101.5,sessions:1,minutes:42,sleep:7.5,partial_today:true,flags:[]}};
