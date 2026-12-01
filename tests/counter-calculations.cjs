// The first three workbook pages have separate checks for register occupancy.
module.exports=async function solveCalculations(dialog){
  const next=dialog.getByRole('button',{name:'Дальше',exact:true});
  const check=dialog.getByRole('button',{name:'Проверить расчёт'});
  for(const answers of [['1 536'],['4'],['768','786 432','128','6144']]){
    await next.click();
    for(const [i,answer] of answers.entries())await dialog.getByRole('textbox').nth(i).fill(answer);
    await check.click();
  }
};
