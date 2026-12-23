// Fictional data, not a real user's workouts. Same Hevy API-shaped fields.
const lift=(id,title,weight,reps=8,sets=3,rpe=8)=>({exercise_template_id:id,title,sets:Array.from({length:sets},()=>({type:'normal',weight_kg:weight,reps,rpe}))});
const session=(index,days,lifts)=>{
  const start=new Date(Date.UTC(2026,11,22-days,18,0));
  return {id:'demo-'+index,title:index%2===0?'Upper body':'Full body',start_time:start.toISOString(),end_time:new Date(+start+57*60000).toISOString(),exercises:lifts};
};
export const demoWorkouts=[
 session(1,0,[lift('bench','Bench press (barbell)',75,8,4,9),lift('row','Cable row',62.5,8,3,7.5),lift('squat','Squat (barbell)',80,8,3,8.5),lift('overhead','Overhead press',30,8,3,8)]),
 session(2,7,[lift('bench','Bench press (barbell)',75),lift('row','Cable row',57.5),lift('squat','Squat (barbell)',87.5),lift('deadlift','Deadlift',100,5)]),
 session(3,14,[lift('bench','Bench press (barbell)',75),lift('row','Cable row',57.5),lift('squat','Squat (barbell)',90)]),
 session(4,21,[lift('bench','Bench press (barbell)',75),lift('row','Cable row',55),lift('squat','Squat (barbell)',87.5)]),
 session(5,28,[lift('bench','Bench press (barbell)',72.5),lift('row','Cable row',55),lift('squat','Squat (barbell)',85)])
];
