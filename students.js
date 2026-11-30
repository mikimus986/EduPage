
// Smyšlené ukázkové seznamy žáků. Skupiny A/B jsou stálé a nemění se.
(() => {
  const firstNames = [
    "Adam","Barbora","Daniel","Eliška","Filip","Gabriela","Jakub","Karolína",
    "Matěj","Natálie","Ondřej","Tereza","Vojtěch","Anna","David","Klára",
    "Lukáš","Sofie","Tomáš","Veronika"
  ];
  const surnames = [
    "Novák","Svobodová","Dvořák","Černá","Procházka","Kučerová","Veselý","Horáková",
    "Němec","Marková","Pokorný","Pospíšilová","Hájek","Králová","Jelínek","Růžičková",
    "Beneš","Fialová","Sedláček","Kolářová"
  ];
  const students = {};
  ["6","7","8","9"].forEach(classId => {
    students[classId] = firstNames.map((first, i) => ({
      id: `${classId}-${String(i+1).padStart(2,"0")}`,
      name: `${first} ${surnames[i]}`,
      group: i < 10 ? "A" : "B"
    }));
  });
  window.schoolData.students = students;
})();
