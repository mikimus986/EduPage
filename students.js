// Ukázkoví žáci. Skupiny A/B jsou stálé a nezávislé na pohlaví.
// Pohlaví se používá pouze při rozdělení hodin tělesné výchovy.
(() => {
  const roster7 = [
    "Adam Novák","Barbora Svobodová","Daniel Dvořák","Eliška Černá","Filip Procházka",
    "Gabriela Kučerová","Jakub Veselý","Karolína Horáková","Matěj Němec","Natálie Marková",
    "Ondřej Pokorný","Tereza Pospíšilová","Vojtěch Hájek","Anna Králová","David Jelínek",
    "Klára Růžičková","Lukáš Beneš","Sofie Fialová","Tomáš Sedláček","Veronika Kolářová"
  ];
  const rosters = {
    "6":["Aleš Konečný","Bára Malá","Boris Kříž","Cecílie Urbanová","Čeněk Blažek","Diana Vlčková","Dominik Šimek","Ema Bartošová","Erik Tichý","Hana Poláková","Jáchym Marek","Julie Navrátilová","Kryštof Pokorný","Laura Kučerová","Marek Veselý","Nela Černá","Patrik Beneš","Petra Fialová","Radek Doležal","Šárka Krejčí"],
    "8":["Antonín Beran","Beáta Holubová","Bohumil Kratochvíl","Denisa Křížová","Dušan Vávra","Edita Němcová","František Blažek","Hana Křížová","Igor Čermák","Jana Hrušková","Kamil Procházka","Leona Marešová","Milan Toman","Nikola Pospíšilová","Oliver Štěpánek","Pavla Bílá","Richard Kovář","Simona Pokorná","Václav Růžička","Zuzana Dvořáková"],
    "9":["Andrej Fiala","Aneta Králová","Benedikt Marek","Alena Denisová","Eduard Černý","Frida Veselá","Gustav Novotný","Ivana Němcová","Jaroslav Šimek","Karolína Křížová","Ladislav Urban","Magdalena Blažková","Norbert Tichý","Olga Beranová","Pavel Holub","Renata Vávrová","Stanislav Doležal","Tereza Bílá","Viktor Hruška","Zdena Konečná"]
  };
  const female = new Set([
    "Barbora","Eliška","Gabriela","Karolína","Natálie","Tereza","Anna","Klára","Sofie","Veronika",
    "Bára","Cecílie","Diana","Ema","Hana","Julie","Laura","Nela","Petra","Šárka","Beáta","Denisa",
    "Edita","Jana","Leona","Nikola","Pavla","Simona","Zuzana","Aneta","Alena","Frida","Ivana",
    "Magdalena","Olga","Renata","Zdena"
  ]);
  const make = (classId,names) => names.map((name,i) => {
    const first=name.split(" ")[0];
    const isGirl=female.has(first);
    return {id:`${classId}-${String(i+1).padStart(2,"0")}`,name,group:i<10?"A":"B",gender:isGirl?"holky":"kluci"};
  });
  const students={"6":make("6",rosters["6"]),"7":make("7",roster7),"8":make("8",rosters["8"]),"9":make("9",rosters["9"])};
  const enrollment = {
    pnp7:["Adam Novák","Daniel Dvořák","Gabriela Kučerová","David Jelínek","Klára Růžičková"],
    pnp9ByGroup:{
      A:["Andrej Fiala","Aneta Králová","Benedikt Marek","Alena Denisová","Eduard Černý"],
      B:["Frida Veselá","Gustav Novotný","Ivana Němcová","Jaroslav Šimek","Karolína Křížová"]
    },
    englishSeminar9:["Andrej Fiala","Aneta Králová","Benedikt Marek","Alena Denisová","Eduard Černý","Frida Veselá","Gustav Novotný"]
  };
  window.schoolData.students=students;
  window.schoolData.enrollment=enrollment;
})();
