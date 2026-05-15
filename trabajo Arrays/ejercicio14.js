 // 1. Arrays: Inicializamos con algunos datos de ejemplo
        let estudiantes = [];

        // Referencias al DOM
        const form = document.getElementById('formCalificacion');
        const inputNombre = document.getElementById('inputNombre');
        const inputNota = document.getElementById('inputNota');
        const estadisticasSection = document.getElementById('estadisticas');
        const rankingSection = document.getElementById('ranking');

        // Funcionalidad: Registrar calificaciones
        form.addEventListener('submit', (e) => {
            e.preventDefault(); // Evita recargar la página
            const nombre = inputNombre.value.trim();
            const nota = parseFloat(inputNota.value);

            if (nombre && !isNaN(nota) && nota >= 0 && nota <= 5) {
                estudiantes.push({ nombre, nota }); // Agrega al array
                inputNombre.value = '';
                inputNota.value = '';
                renderizar(); // Actualiza la vista
            }
        });

        // Funcionalidad: Calcular promedios usando reduce()
        const calcularPromedio = () => {
            if (estudiantes.length === 0) return 0;
            const suma = estudiantes.reduce((acc, e) => acc + e.nota, 0);
            return (suma / estudiantes.length).toFixed(2);
        };

        // Funcionalidad: Filtrar aprobados y reprobados usando filter()
        const filtrarEstudiantes = () => {
            const aprobados = estudiantes.filter(e => e.nota >= 3);
            const reprobados = estudiantes.filter(e => e.nota < 3);
            return { aprobados, reprobados };
        };

        // Funcionalidad: Mostrar ranking usando sort() y map()
        const generarRankingHTML = () => {
            // sort(): Ordenar de mayor a menor nota (creamos una copia con [...] para no mutar el original)
            const ranking = [...estudiantes].sort((a, b) => b.nota - a.nota);

            // map() y Template literals: Generar tarjetas HTML
            return ranking.map((e, index) => `
                <article class="card ${e.nota >= 3 ? 'aprobado' : 'reprobado'}">
                    <h3>#${index + 1} - ${e.nombre}</h3>
                    <p>Nota: ${e.nota.toFixed(1)} - ${e.nota >= 3 ? '✅ Aprobado' : '❌ Reprobado'}</p>
                </article>
            `).join('');
        };

        // Función principal para pintar la interfaz
        const renderizar = () => {
            const { aprobados, reprobados } = filtrarEstudiantes();
            const promedio = calcularPromedio();

            // Pintar Estadísticas
            estadisticasSection.innerHTML = `
                <h2>Estadísticas Generales</h2>
                <p><strong>Promedio General:</strong> ${promedio}</p>
                <p><strong>Aprobados:</strong> ${aprobados.length} | <strong>Reprobados:</strong> ${reprobados.length}</p>
            `;

            // Pintar Ranking
            rankingSection.innerHTML = `
                <h2>Ranking de Estudiantes</h2>
                <section class="grid">${generarRankingHTML()}</section>
            `;
        };

        // Renderizado inicial al cargar la página
        renderizar();