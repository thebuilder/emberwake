// Ground attacks with more than one drawing per beat live in strikes.cjs.
const poses={
  idle:[0,0,0,0,0,0,0,0],walk:[1,2,4,3,2,4],run:[5,6,22,5,6,22],
  charge:[10,10],
  dash:[22,22],jump:[7],fall:[7],jatk:[7,12],jkick:[7,8],plunge:[14],
  hurt:[15,15],down:[16,17],getup:[18,9],magic:[9,19],ride:[23,23],
  grab:[20],knee:[20,21,20],throw:[9,19,20],held:[15],land:[9,0]
};
const hog={idle:[0,1,2,1],run:[4,5,6,7],gore:[8,9,10,3],hurt:[11]};
module.exports=(name,tag)=>{
  if(name==='hog') return hog[tag];
  if(name==='warlord'||name==='hollow'){
    const guard={jump:[40],fall:[42],land:[47,44],getup:[47,44],dash:[46,46],magic:[45,name==='warlord'?34:44]};
    if(guard[tag])return guard[tag];
  }
  if(tag==='dash'&&['vael','sirra'].includes(name))return [11,11];
  if(tag==='charge'){
    if(name==='warlord')return [34,34];
    if(['sirra','hollow'].includes(name))return [30,30];
  }
  return poses[tag];
};
