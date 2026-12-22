// A negative ID selects the opposite view for a backstrike or spin.
const poses={
  idle:[0,0,0,0,0,0,0,0],walk:[1,2,4,3,2,4],run:[5,6,22,5,6,22],
  atk1:[10,11,11,24], atk2:[12,11,13,24], atk3:[13,11,14,14,24],
  back:[24,-11,-12,24], charge:[10,10], heavy:[13,14,14,24],
  dash:[22,22],jump:[7],fall:[7],jatk:[7,12],jkick:[7,8],plunge:[14],
  hurt:[15,15],down:[16,17],getup:[18,9],magic:[9,19],ride:[23,23],
  grab:[20],knee:[20,21,20],throw:[9,19,20],held:[15],land:[9,0]
};
const hog={idle:[0,1,2,1],run:[4,5,6,7],gore:[8,9,10,3],hurt:[11]};
module.exports=(name,tag,count)=>{
  if(name==='hog') return hog[tag];
  if(name==='vael'&&tag==='atk1')return [10,11,12,24];
  if(name==='maelis'&&tag==='atk2')return [12,11,10,24];
  if(['vael','torvin'].includes(name)&&tag==='atk3')return [13,11,14,12,24];
  if(tag==='heavy'&&count===6)return [11,12,-11,-13,11,24];
  if(name==='maelis'&&['heavy','atk3'].includes(tag))return [10,11,11,24,0].slice(0,count);
  if(name==='sirra'&&tag==='dash')return [11,11];
  if(name==='vael'&&tag==='dash')return [11,11];
  if(name==='torvin'&&tag==='atk1')return [10,11,12,24];
  if(tag==='atk2'&&['sirra','hollow'].includes(name))return [24,11,12,24];
  return poses[tag];
};
