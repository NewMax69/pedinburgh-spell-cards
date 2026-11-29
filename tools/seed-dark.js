(() => {
  const now = Date.now();
  const card = {
    id: "custom-dark",
    name: "Тёмная карта",
    level: 5,
    school: "Некромантия",
    ritual: false,
    casting: "Действие",
    range: "18 метров",
    duration: "1 минута",
    components: "В, С",
    art: "Тьма сгущается у твоих ладоней и тянется к цели.",
    body: ["**Спасбросок:** Цель получает 3d8 урона некротической энергией."],
    upgrade: "Улучшение: +1d8 за уровень ячейки выше 5-го.",
    status: "edited",
    custom: true,
    createdAt: now,
    updatedAt: now,
    theme: {
      header: "#2B3B57",
      accent: "#8FB4E8",
      ink: "#F2F5FA",
      paper: "#1B2433",
      frame: "#8FB4E8",
      badge: "#101828",
      title: "#FFFFFF",
      body: "#DCE6F5",
      footer: "#8FB4E8",
    },
  };
  localStorage.setItem("pedinburgh:customCards", JSON.stringify([card]));
  return "seeded";
})()
