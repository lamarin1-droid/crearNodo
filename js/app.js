(() => {
  // Estado inicial basado en el mockup (A, B, C)
  const nodes = [
    { id: "A", x: 140, y: 120 },
    { id: "B", x: 460, y: 290 },
    { id: "C", x: 170, y: 310 }
  ];

  // Matriz de adyacencia (grafo no dirigido)
  // edges[i][j] = distancia en Km (0 si no existe conexión)
  let adjacencyMatrix = [
    [0, 10, 5],
    [10, 0, 12],
    [5, 12, 0]
  ];

  let lastResult = {
    origin: "A",
    destination: "B",
    directDistance: 10,
    bestPath: ["A", "B"],
    bestDistance: 10
  };

  // Referencias del DOM
  const screens = {
    home: document.getElementById("screen-home"),
    form: document.getElementById("screen-form"),
    viz: document.getElementById("screen-viz")
  };

  const nodeCountBadge = document.getElementById("node-count-badge");
  const inputOrigin = document.getElementById("input-origin");
  const inputDestination = document.getElementById("input-destination");
  const inputNewNode = document.getElementById("input-new-node");
  const selectFrom = document.getElementById("select-from");
  const selectTo = document.getElementById("select-to");
  const inputWeight = document.getElementById("input-weight");
  const nodesListChips = document.getElementById("nodes-list-chips");
  const nodesDatalist = document.getElementById("nodes-datalist");
  const formFeedback = document.getElementById("form-feedback");

  const graphSvg = document.getElementById("graph-svg");
  const routeDirectText = document.getElementById("route-direct-text");
  const routeBestText = document.getElementById("route-best-text");

  const matrixModal = document.getElementById("matrix-modal");
  const matrixContainer = document.getElementById("matrix-container");

  // Navegación entre las 3 pantallas
  function showScreen(name) {
    Object.values(screens).forEach((el) => el.classList.remove("active"));
    screens[name].classList.add("active");
    if (name === "viz") {
      renderGraph();
      renderRouteSummary();
    }
  }

  function normalizeName(value) {
    return value.trim().toUpperCase();
  }

  function getNodeIndex(id) {
    return nodes.findIndex((n) => n.id === id);
  }

  function setFeedback(message, type = "") {
    formFeedback.textContent = message;
    formFeedback.className = `feedback ${type}`;
  }

  // Sincroniza badge, chips, selects y datalist
  function syncUI() {
    nodeCountBadge.textContent = nodes.length;

    nodesListChips.innerHTML = "";
    nodesDatalist.innerHTML = "";
    const prevFrom = selectFrom.value;
    const prevTo = selectTo.value;

    selectFrom.innerHTML = "";
    selectTo.innerHTML = "";

    nodes.forEach((node) => {
      const chip = document.createElement("span");
      chip.className = "chip";
      chip.textContent = node.id;
      nodesListChips.appendChild(chip);

      const optionList = document.createElement("option");
      optionList.value = node.id;
      nodesDatalist.appendChild(optionList);

      const opt1 = document.createElement("option");
      opt1.value = node.id;
      opt1.textContent = node.id;
      selectFrom.appendChild(opt1);

      const opt2 = document.createElement("option");
      opt2.value = node.id;
      opt2.textContent = node.id;
      selectTo.appendChild(opt2);
    });

    if (nodes.length >= 2) {
      selectFrom.value = nodes.some((n) => n.id === prevFrom) ? prevFrom : nodes[0].id;
      selectTo.value = nodes.some((n) => n.id === prevTo) ? prevTo : nodes[1].id;
    }
  }

  // Agregar nuevo nodo a la red y expandir la matriz de adyacencia
  function addNode(rawName) {
    const id = normalizeName(rawName);
    if (!id) {
      setFeedback("Escribe un nombre válido para el nodo.", "error");
      return false;
    }
    if (getNodeIndex(id) !== -1) {
      setFeedback(`El nodo "${id}" ya existe.`, "error");
      return false;
    }

    const angle = (nodes.length * 1.45) % (Math.PI * 2);
    const x = Math.round(300 + Math.cos(angle) * 165);
    const y = Math.round(210 + Math.sin(angle) * 120);

    nodes.push({ id, x, y });
    adjacencyMatrix.forEach((row) => row.push(0));
    adjacencyMatrix.push(new Array(nodes.length).fill(0));

    syncUI();
    setFeedback(`Nodo "${id}" agregado correctamente.`, "ok");
    return true;
  }

  // Guardar o actualizar conexión entre dos nodos
  function addOrUpdateEdge(fromId, toId, weight) {
    const i = getNodeIndex(fromId);
    const j = getNodeIndex(toId);
    if (i === -1 || j === -1) {
      setFeedback("Selecciona nodos válidos.", "error");
      return;
    }
    if (i === j) {
      setFeedback("El origen y destino deben ser distintos.", "error");
      return;
    }
    if (!Number.isFinite(weight) || weight <= 0) {
      setFeedback("Ingresa una distancia mayor a 0 Km.", "error");
      return;
    }

    adjacencyMatrix[i][j] = weight;
    adjacencyMatrix[j][i] = weight;
    setFeedback(`Conexión ${fromId} ↔ ${toId} guardada (${weight} Km).`, "ok");
  }

  // Algoritmo de Dijkstra usando la matriz de adyacencia
  function dijkstra(startIdx, endIdx) {
    const n = nodes.length;
    const dist = new Array(n).fill(Infinity);
    const prev = new Array(n).fill(null);
    const visited = new Array(n).fill(false);

    dist[startIdx] = 0;

    for (let step = 0; step < n; step++) {
      let u = -1;
      let minDist = Infinity;

      for (let i = 0; i < n; i++) {
        if (!visited[i] && dist[i] < minDist) {
          minDist = dist[i];
          u = i;
        }
      }

      if (u === -1 || u === endIdx) break;
      visited[u] = true;

      for (let v = 0; v < n; v++) {
        const w = adjacencyMatrix[u][v];
        if (w > 0 && !visited[v]) {
          const alt = dist[u] + w;
          if (alt < dist[v]) {
            dist[v] = alt;
            prev[v] = u;
          }
        }
      }
    }

    if (dist[endIdx] === Infinity) {
      return { path: [], distance: Infinity };
    }

    const path = [];
    for (let at = endIdx; at !== null; at = prev[at]) {
      path.push(nodes[at].id);
    }
    path.reverse();

    return { path, distance: dist[endIdx] };
  }

  function isEdgeInPath(a, b, path) {
    for (let i = 0; i < path.length - 1; i++) {
      if (
        (path[i] === a && path[i + 1] === b) ||
        (path[i] === b && path[i + 1] === a)
      ) {
        return true;
      }
    }
    return false;
  }

  // Renderizado de texto en la tarjeta flotante
  function renderRouteSummary() {
    const { origin, destination, directDistance, bestPath, bestDistance } = lastResult;

    if (directDistance > 0) {
      routeDirectText.textContent = `${origin} → ${destination} (${directDistance} Km)`;
    } else {
      routeDirectText.textContent = "Sin ruta directa";
    }

    if (bestPath.length > 0 && Number.isFinite(bestDistance)) {
      routeBestText.textContent = `${bestPath.join(" → ")} (${bestDistance} Km)`;
    } else {
      routeBestText.textContent = "No existe ruta entre estos nodos";
    }
  }

  // Renderizado SVG del grafo con nodos arrastrables
  function renderGraph() {
    const svgNS = "http://www.w3.org/2000/svg";
    graphSvg.innerHTML = "";

    // 1. Dibujar aristas
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const weight = adjacencyMatrix[i][j];
        if (weight <= 0) continue;

        const n1 = nodes[i];
        const n2 = nodes[j];
        const inBest = isEdgeInPath(n1.id, n2.id, lastResult.bestPath);

        const line = document.createElementNS(svgNS, "line");
        line.setAttribute("x1", n1.x);
        line.setAttribute("y1", n1.y);
        line.setAttribute("x2", n2.x);
        line.setAttribute("y2", n2.y);
        line.setAttribute("stroke", inBest ? "#2563EB" : "#94A3B8");
        line.setAttribute("stroke-width", inBest ? "4" : "2.5");
        if (inBest) {
          line.setAttribute("stroke-dasharray", "8 6");
        }
        graphSvg.appendChild(line);

        // Etiqueta de peso en Km
        const midX = (n1.x + n2.x) / 2;
        const midY = (n1.y + n2.y) / 2;

        const pill = document.createElementNS(svgNS, "rect");
        pill.setAttribute("x", midX - 24);
        pill.setAttribute("y", midY - 12);
        pill.setAttribute("width", "48");
        pill.setAttribute("height", "22");
        pill.setAttribute("rx", "6");
        pill.setAttribute("fill", "#FFFFFF");
        pill.setAttribute("stroke", inBest ? "#BFDBFE" : "#E2E8F0");
        graphSvg.appendChild(pill);

        const label = document.createElementNS(svgNS, "text");
        label.setAttribute("x", midX);
        label.setAttribute("y", midY + 3);
        label.setAttribute("text-anchor", "middle");
        label.setAttribute("font-size", "12");
        label.setAttribute("font-weight", "700");
        label.setAttribute("fill", inBest ? "#1D4ED8" : "#334155");
        label.textContent = `${weight} Km`;
        graphSvg.appendChild(label);
      }
    }

    // 2. Dibujar nodos
    nodes.forEach((node) => {
      const group = document.createElementNS(svgNS, "g");
      group.classList.add("node-group");
      group.setAttribute("data-id", node.id);

      const isSelected =
        node.id === lastResult.origin || node.id === lastResult.destination;

      const halo = document.createElementNS(svgNS, "circle");
      halo.setAttribute("cx", node.x);
      halo.setAttribute("cy", node.y);
      halo.setAttribute("r", isSelected ? "26" : "22");
      halo.setAttribute("fill", isSelected ? "rgba(37, 99, 235, 0.16)" : "rgba(148, 163, 184, 0.14)");
      group.appendChild(halo);

      const circle = document.createElementNS(svgNS, "circle");
      circle.setAttribute("cx", node.x);
      circle.setAttribute("cy", node.y);
      circle.setAttribute("r", "18");
      circle.setAttribute("fill", "#FFFFFF");
      circle.setAttribute("stroke", isSelected ? "#2563EB" : "#475569");
      circle.setAttribute("stroke-width", "3");
      group.appendChild(circle);

      const text = document.createElementNS(svgNS, "text");
      text.setAttribute("x", node.x);
      text.setAttribute("y", node.y + 5);
      text.setAttribute("text-anchor", "middle");
      text.setAttribute("font-size", "14");
      text.setAttribute("font-weight", "800");
      text.setAttribute("fill", "#0F172A");
      text.textContent = node.id;
      group.appendChild(text);

      enableDrag(group, node);
      graphSvg.appendChild(group);
    });
  }

  // Arrastre de nodos dentro del SVG
  function enableDrag(element, node) {
    let dragging = false;

    const getSvgCoords = (event) => {
      const pt = graphSvg.createSVGPoint();
      pt.x = event.clientX;
      pt.y = event.clientY;
      return pt.matrixTransform(graphSvg.getScreenCTM().inverse());
    };

    element.addEventListener("pointerdown", (e) => {
      dragging = true;
      element.setPointerCapture(e.pointerId);
    });

    element.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      const coords = getSvgCoords(e);
      node.x = Math.max(28, Math.min(572, coords.x));
      node.y = Math.max(28, Math.min(392, coords.y));
      renderGraph();
    });

    element.addEventListener("pointerup", () => {
      dragging = false;
    });
  }

  // Renderizado de la tabla de Matriz de Adyacencia
  function renderMatrixTable() {
    let html = '<table class="matrix-table"><thead><tr><th></th>';
    nodes.forEach((n) => {
      html += `<th>${n.id}</th>`;
    });
    html += "</tr></thead><tbody>";

    nodes.forEach((rowNode, i) => {
      html += `<tr><th>${rowNode.id}</th>`;
      nodes.forEach((_, j) => {
        const val = adjacencyMatrix[i][j];
        const cls = val > 0 ? ' class="has-edge"' : "";
        html += `<td${cls}>${val}</td>`;
      });
      html += "</tr>";
    });

    html += "</tbody></table>";
    matrixContainer.innerHTML = html;
  }

  // Eventos de navegación y botones
  document.getElementById("btn-go-form").addEventListener("click", () => {
    setFeedback("");
    showScreen("form");
  });

  document.getElementById("btn-back-home").addEventListener("click", () => {
    showScreen("home");
  });

  document.getElementById("btn-back-form").addEventListener("click", () => {
    showScreen("form");
  });

  document.getElementById("btn-add-node").addEventListener("click", () => {
    if (addNode(inputNewNode.value)) {
      inputNewNode.value = "";
      inputNewNode.focus();
    }
  });

  document.getElementById("btn-add-edge").addEventListener("click", () => {
    const fromId = selectFrom.value;
    const toId = selectTo.value;
    const weight = Number(inputWeight.value);
    addOrUpdateEdge(fromId, toId, weight);
    inputWeight.value = "";
  });

  document.getElementById("btn-calc-route").addEventListener("click", () => {
    const origin = normalizeName(inputOrigin.value) || "A";
    const destination = normalizeName(inputDestination.value) || "B";

    const startIdx = getNodeIndex(origin);
    const endIdx = getNodeIndex(destination);

    if (startIdx === -1 || endIdx === -1) {
      setFeedback("El nodo de origen o destino no existe en la red.", "error");
      return;
    }
    if (startIdx === endIdx) {
      setFeedback("El origen y el destino deben ser nodos diferentes.", "error");
      return;
    }

    const directDistance = adjacencyMatrix[startIdx][endIdx];
    const best = dijkstra(startIdx, endIdx);

    lastResult = {
      origin,
      destination,
      directDistance,
      bestPath: best.path,
      bestDistance: best.distance
    };

    showScreen("viz");
  });

  document.getElementById("btn-toggle-matrix").addEventListener("click", () => {
    renderMatrixTable();
    matrixModal.classList.remove("hidden");
  });

  document.getElementById("btn-close-matrix").addEventListener("click", () => {
    matrixModal.classList.add("hidden");
  });

  matrixModal.addEventListener("click", (e) => {
    if (e.target === matrixModal) {
      matrixModal.classList.add("hidden");
    }
  });

  // Inicialización
  syncUI();
})();
