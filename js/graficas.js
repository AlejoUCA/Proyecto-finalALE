const sheetCsvUrl = "https://docs.google.com/spreadsheets/d/e/2PACX-1vTRaSHXk450uPAshEIeRX-DrVPDQkE9MX2Y8Qw1mI9FPjxluY-nA5fqSpvGzdLaMtFYal6Fpf3amP0n/pub?gid=0&single=true&output=csv";
const activityColumns = [
  { key: "Caminatas", color: "#2f6d57" },
  { key: "Escapadas Finde", color: "#d99052" },
  { key: "Nacionales", color: "#6485b7" },
  { key: "Internacionales", color: "#a16d9b" }
];
const statusElement = document.getElementById("chart-status");
const refreshButton = document.getElementById("refresh-chart");
const chartCanvas = document.getElementById("travel-chart");
let travelChart;

function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = "";
  let insideQuotes = false;

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];

    if (character === '"') {
      if (insideQuotes && text[index + 1] === '"') {
        cell += '"';
        index += 1;
      } else {
        insideQuotes = !insideQuotes;
      }
    } else if (character === "," && !insideQuotes) {
      row.push(cell.trim());
      cell = "";
    } else if ((character === "\n" || character === "\r") && !insideQuotes) {
      if (character === "\r" && text[index + 1] === "\n") index += 1;
      row.push(cell.trim());
      if (row.some(value => value !== "")) rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += character;
    }
  }

  row.push(cell.trim());
  if (row.some(value => value !== "")) rows.push(row);
  return rows;
}

function parseRating(value, rowNumber, columnName) {
  const normalized = value.replace(",", ".");
  const rating = Number(normalized);

  if (!Number.isFinite(rating) || rating < 0 || rating > 10) {
    throw new Error(`El valor de "${columnName}" en la fila ${rowNumber} no es una puntuación válida entre 0 y 10.`);
  }

  return rating;
}

function makeDatasets(headers, rows) {
  const ageColumn = headers.indexOf("Rango edades");
  if (ageColumn === -1) {
    throw new Error('No se encontró la columna "Rango edades" en la hoja.');
  }

  const missingColumn = activityColumns.find(activity => !headers.includes(activity.key));
  if (missingColumn) {
    throw new Error(`No se encontró la columna "${missingColumn.key}" en la hoja.`);
  }

  const usableRows = rows.filter(row => row[ageColumn]);
  if (usableRows.length === 0) {
    throw new Error("La hoja no contiene filas con rangos de edad.");
  }

  return {
    labels: usableRows.map(row => row[ageColumn]),
    datasets: activityColumns.map(activity => {
      const columnIndex = headers.indexOf(activity.key);
      return {
        label: activity.key,
        data: usableRows.map((row, index) => {
          const value = row[columnIndex];
          if (value === undefined || value === "") {
            throw new Error(`Falta un valor de "${activity.key}" para el rango ${row[ageColumn]}.`);
          }
          return parseRating(value, index + 2, activity.key);
        }),
        borderColor: activity.color,
        backgroundColor: activity.color,
        borderWidth: 3,
        pointRadius: 4,
        pointHoverRadius: 6,
        tension: 0.25
      };
    })
  };
}

async function loadChart() {
  refreshButton.disabled = true;
  statusElement.classList.remove("status-error");
  statusElement.textContent = "Cargando datos de Google Sheets…";

  try {
    const response = await fetch(`${sheetCsvUrl}&_=${Date.now()}`, { cache: "no-store" });
    if (!response.ok) {
      throw new Error(`Google Sheets respondió con el estado ${response.status}.`);
    }

    const csvText = (await response.text()).replace(/^\uFEFF/, "");
    const [headerRow, ...dataRows] = parseCsv(csvText);
    if (!headerRow || dataRows.length === 0) {
      throw new Error("La hoja está vacía o no se pudo interpretar el CSV.");
    }

    const chartData = makeDatasets(headerRow, dataRows);
    if (travelChart) travelChart.destroy();

    travelChart = new Chart(chartCanvas, {
      type: "line",
      data: chartData,
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: "index", intersect: false },
        plugins: {
          legend: { position: "bottom", labels: { usePointStyle: true, padding: 20 } },
          tooltip: { callbacks: { label: context => `${context.dataset.label}: ${context.parsed.y}/10` } }
        },
        scales: {
          y: {
            min: 0,
            max: 10,
            title: { display: true, text: "Valoración (0–10)" },
            ticks: { stepSize: 1 }
          },
          x: { title: { display: true, text: "Rango de edad" } }
        }
      }
    });

    statusElement.textContent = `Datos cargados correctamente: ${chartData.labels.length} rangos de edad.`;
  } catch (error) {
    statusElement.classList.add("status-error");
    statusElement.textContent = `No se pudieron cargar las gráficas. ${error.message} Comprueba que la hoja siga publicada y que la conexión a internet esté disponible.`;
    console.error("Error al cargar los datos de Google Sheets:", error);
  } finally {
    refreshButton.disabled = false;
  }
}

refreshButton.addEventListener("click", loadChart);
loadChart();
