# Material Design 3 (M3) — Arquitectura de Interacción, State Layers y Ripple

Guía técnica y metodológica sobre la implementación de **Interaction States** y **State Layers** según la especificación de **Material Design 3 (M3)** y **M3 Expressive**, utilizando **Angular 19** y **Tailwind CSS v4**.

---

## 1. Filosofía de Diseño: La Física de la Interacción

En el diseño web tradicional, los estados de interacción suelen resolverse alterando artificialmente el color de fondo mediante utilidades cosméticas (por ejemplo, filtros como `hover:brightness-95`, transiciones arbitrarias o clases de opacidad ad-hoc). 

Este enfoque presenta deficiencias sistemáticas:
- **Destruye el contraste accesible**: Aclarar u oscurecer fondos mediante filtros altera las relaciones de luminancia y quiebra los ratios WCAG en fondos claros u oscuros.
- **Inconsistencia táctil**: No existe una respuesta física coherente; el elemento parece una imagen estática que cambia de tonalidad.
- **Falta de origen espacial**: El usuario no recibe retroalimentación en el punto exacto donde hizo contacto con el puntero o el dedo.

En **Material Design 3**, los componentes son tratados como **superficies físicas**. La superficie nunca cambia su color intrínseco; en su lugar, proyecta una **capa de estado (*State Layer*)** semitransparente que absorbe la interacción del usuario y propaga una onda de choque (*Ripple*) desde el punto de impacto.

---

## 2. Anatomía de Tres Capas

Cada elemento interactivo en M3 se estructura en tres capas conceptuales superpuestas:

```text
┌────────────────────────────────────────────────────────┐
│  CAPA 3: Contenido (Label, Iconos)           z-index: 10│
├────────────────────────────────────────────────────────┤
│  CAPA 2: State Layer & Ripple (Interacción)  z-index: 0 │
├────────────────────────────────────────────────────────┤
│  CAPA 1: Contenedor Base (Geometría y Fondo) z-index: 0 │
└────────────────────────────────────────────────────────┘
```

```mermaid
flowchart TD
    subgraph Componente["Componente M3 Interactivo"]
        L3["Capa 3: Contenido (z-index: 10)<br/>Texto e Iconografía visibles"]
        L2["Capa 2: State Layer & Ripple (z-index: 0)<br/>Superposición transparente con opacidades normativas"]
        L1["Capa 1: Contenedor Base<br/>Superficie, radio de curvatura y elevación tonal"]
    end

    Input["Evento del Usuario (Pointer / Focus)"] -->|Impacta en| L2
    L2 -.->|Aplica opacidad matemática| Componente
```

### 2.1. Capa 1: El Contenedor Base
Define la forma geométrica (`rounded-md-sys-corner-*`), el fondo semántico (`bg-md-sys-surface`, `bg-md-sys-primary`) y el nivel de elevación base (`shadow-md-sys-elevation-*`).

### 2.2. Capa 2: State Layer y Ripple
Superficie transparente (`absolute inset-0 rounded-[inherit]`) que utiliza el **color del contenido** (`on-primary`, `primary`, `on-surface`) con opacidades matemáticas estrictas:

| Estado de Interacción | Opacidad M3 | Variable CSS / Token | Comportamiento Físico |
| :--- | :--- | :--- | :--- |
| **Hover** | `8%` (`0.08`) | `--opacity-md-sys-state-hover` | Cobertura estática uniforme sobre todo el contenedor |
| **Focus Visible** | `12%` (`0.12`) | `--opacity-md-sys-state-focus` | Indica navegación activa por teclado |
| **Pressed** | `12%` (`0.12`) | `--opacity-md-sys-state-pressed` | Onda circular dinámica (*Ripple*) centrada en el puntero |
| **Dragged** | `16%` (`0.16`) | `--opacity-md-sys-state-dragged` | Arrastre de elementos reordenables |

### 2.3. Capa 3: El Contenido
El texto y los iconos se protegen mediante posicionamiento relativo (`relative z-10`), garantizando que la onda táctil y la capa de estado permanezcan visualmente por debajo de la tipografía.

---

## 3. Clasificación: Componentes Interactivos vs. Pasivos

No todos los componentes del sistema deben portar un State Layer. La asignación depende de su rol funcional:

| Familia de Componentes | Componentes | ¿Requiere State Layer? | Justificación Arquitectónica |
| :--- | :--- | :---: | :--- |
| **Acciones** | `M3Button`, `M3IconButton`, `M3Fab`, `M3SegmentedButton` | **SÍ** | Son receptores primarios de eventos `click` y `keydown`. |
| **Selección y Navegación** | `M3Tabs`, `M3Chip` (clickable), `M3NavigationBar`, `M3NavigationRail` | **SÍ** | Cambian de estado activo mediante interacción directa. |
| **Controles de Formulario** | `M3Switch`, `M3Checkbox`, `M3Radio` | **SÍ** | Contienen áreas de toque que confirman el cambio de valor. |
| **Contenedores Flexibles** | `M3Card` (cuando `interactive=true`) | **CONDICIONAL** | Solo si la tarjeta opera como botón o enlace accionable. |
| **Superficies Pasivas** | `M3Divider`, `M3Badge`, `M3LinearProgress`, `M3CircularProgress` | **NO** | Son elementos de lectura pura; añadir capas consume memoria innecesariamente. |

---

## 4. Implementación Técnica en Angular 19

En lugar de duplicar etiquetas `<div>` o `<span>` en cada plantilla HTML, se aplica el patrón de **Composición mediante Directivas**.

### 4.1. `M3StateLayerDirective`
Ubicada en `src/app/shared/ui/m3-state-layer/m3-state-layer.directive.ts`.

Responsabilidades:
1. **Inyección en el DOM**: Genera un elemento auxiliar de superposición que hereda automáticamente el radio de curvatura del contenedor anfitrión (`rounded-[inherit]`).
2. **Cálculo Geométrico del Ripple**:
   - Detecta las coordenadas relativas del impacto:
     $$\Delta x = x_{\text{pointer}} - x_{\text{bounding}}$$
     $$\Delta y = y_{\text{pointer}} - y_{\text{bounding}}$$
   - Calcula el radio máximo mediante la hipotenusa hacia el vértice más distante:
     $$r = \sqrt{\max(x, w - x)^2 + \max(y, h - y)^2}$$
   - Esto asegura que el círculo táctil cubra íntegramente el contenedor sin importar dónde se originó el clic.
3. **Desacoplamiento de Zona (`NgZone.runOutsideAngular`)**:
   Los escuchadores de eventos `pointerdown`, `pointerup` y `pointercancel` se ejecutan fuera de la zona de Angular para evitar disparar ciclos innecesarios de detección de cambios en animaciones a 60/120 Hz.
4. **Accesibilidad**:
   Evalúa la preferencia del sistema operativo `(prefers-reduced-motion: reduce)`. Si está activa, la onda expansiva se suprime y se pasa directamente al estado final sin animación.

### 4.2. Composición con `hostDirectives`
Los componentes standalone interactivos consumen la directiva directamente en su metadato `@Component`:

```typescript
@Component({
  selector: 'button[m3-button], a[m3-button]',
  standalone: true,
  hostDirectives: [
    {
      directive: M3StateLayerDirective,
      inputs: ['disabled'],
    },
  ],
  // ...
})
export class M3ButtonComponent {
  private readonly stateLayer = inject(M3StateLayerDirective, { host: true });

  constructor() {
    effect(() => {
      // Sincroniza dinámicamente el color del state layer según la variante
      this.stateLayer.setColor(this.resolvedStateColor());
    });
  }
}
```

---

## 5. Caso de Estudio: Refactorización de `M3ButtonComponent`

### Antes (Antipatrón Cosmético)
```typescript
// Antipatrón: uso de filtros de brillo y fondos con opacidades arbitrarias
const variantClasses = {
  filled: 'bg-md-sys-primary text-md-sys-on-primary hover:brightness-95 active:brightness-90',
  outlined: 'border border-md-sys-outline hover:bg-md-sys-primary/8 active:bg-md-sys-primary/12'
};
```
*Problemas:* Filtros agresivos, falta de ripple táctil, opacidades desalineadas y sin elevación dinámica M3.

### Después (Conformidad M3 Sistemática)
```typescript
// Conforme a la especificación: elevación dinámica y state layer físico
const variantClasses = {
  filled: 'bg-md-sys-primary text-md-sys-on-primary hover:shadow-md-sys-elevation-1 active:shadow-none',
  outlined: 'bg-transparent text-md-sys-primary border border-md-sys-outline'
};
// El hover y active se delegan a M3StateLayerDirective con física de onda
```

---

---

## 6. Catálogo de Componentes Refactorizados y Especificaciones Físicas

Todo el conjunto de 30 componentes de `src/app/shared/ui` ha sido alineado estrictamente con las especificaciones de **Material Design 3** y **M3 Expressive**:

### 6.1. Acciones y Botones
- **`M3Button`**: Variantes `filled`, `outlined`, `text`, `elevated`, `tonal`. Elevación dinámica (Filled: descanso 0, hover 1, active 0; Elevated: descanso 1, hover 2, active 1). `hostDirectives: [M3StateLayerDirective]`.
- **`M3IconButton`**: Estándar, `filled`, `tonal`, `outlined`. Soporte toggle (`selected`) con color reactivo en el State Layer.
- **`M3Fab`**: Elevación canónica M3 (descanso 3, hover 4, active 3). Forma `corner-large` (16dp).
- **`M3SegmentedButton`**: Semántica `role="radio"`, `M3StateLayerDirective`, icono de verificación con morfismo zoom.
- **`M3ButtonGroup`**: Variantes `capsule` y `connected`, `hostDirectives: [M3StateLayerDirective]`.

### 6.2. Contenedores y Overlays (Modales)
- **`M3Dialog`**:
  - Forma: `corner-extra-large` (28dp).
  - Elevación: Nivel 3 (`shadow-md-sys-elevation-3`).
  - Scrim: `black/32` con fade físico.
  - Accesibilidad: `role="dialog"`, `aria-modal="true"`, bloqueo de scroll del `body` mientras está montado y cierre automático con tecla `Escape`.
- **`M3BottomSheet`**:
  - Forma: `corner-extra-large` (28dp) exclusivamente en esquinas superiores (`rounded-t-md-sys-corner-extra-large`).
  - Elevación: Nivel 1 (`shadow-md-sys-elevation-1`).
  - Drag handle físico: 32x4dp (`w-8 h-1`), `on-surface-variant/40`, `rounded-full`.
  - Bloqueo de scroll y descarte con `Escape`.
- **`M3Menu` y `M3MenuItem`**:
  - Contenedor: `surface-container`, forma `corner-medium` (12dp M3 Expressive), elevación Nivel 2.
  - Item: 48dp de altura táctil (`h-12`), `role="menuitem"`, `M3StateLayerDirective` con color `on-surface`.
- **`M3Snackbar`**:
  - Contenedor: `inverse-surface`, texto `inverse-on-surface`, forma `corner-xs` (4dp), elevación Nivel 3.
  - Botón de acción: `inverse-primary`, `role="status"` y `aria-live="polite"`.
- **`M3Tooltip`**:
  - Superficie invertida (`inverse-surface`, `inverse-on-surface`), tipografía `body-small` (12sp), forma `corner-xs` (4dp), elevación Nivel 2.

### 6.3. Controles de Formulario e Inputs
- **`M3Switch`**: Track 52x32dp envuelto en área de toque accesible de 48x48dp. Pulgar con morfismo físico (16dp sin seleccionar $\to$ 24dp seleccionado o con icono). Implementación reactiva de `setDisabledState` en CVA.
- **`M3Checkbox`**: Caja 18x18dp dentro de área táctil de 48x48dp con state layer circular de 40dp. Icono check con animación escala `scale-0` a `scale-100`.
- **`M3Radio`**: Anillo 20x20dp dentro de 48x48dp de área de contacto. Punto interior con morfismo zoom.
- **`M3Slider`**: Área de contacto 44x44dp (`h-12`), pulgar de 20x20dp centrado mediante `transform: -translate-x-1/2`, state layer de 40dp con opacidades M3 (8% hover, 12% focus/pressed) y CVA completo con `setDisabledState`.
- **`M3TextField`**: Supresión de `aria-label` redundante, inclusión de `aria-invalid` y `role="alert"` para mensajes de error, alineación del texto a la línea base geométrica.

### 6.4. Navegación y Listas
- **`M3NavigationBar`**: Píldora indicadora activa de 64x32dp con `M3StateLayerDirective`, icono con `font-variation-settings: 'FILL' 1` en estado seleccionado.
- **`M3NavigationRail`**: Píldora de 56x32dp con `M3StateLayerDirective` para navegación vertical.
- **`M3NavigationDrawer`**: Ítem completo con `M3StateLayerDirective` y contenedor `secondary-container` activo.
- **`M3Tabs`**: Semántica `role="tablist"`, indicador físico de 3dp para pestañas primarias y línea divisoria de 2dp para secundarias.
- **`M3List` y `M3ListItem`**: Alturas normativas (1 línea: 56dp, 2 líneas: 72dp, 3 líneas: 88dp), `M3StateLayerDirective` condicional cuando `clickable = true`, soporte para teclado (`Enter`/`Space`).
- **`M3SearchBar`**: Altura de 56dp, forma `corner-full`, `M3StateLayerDirective` en botones de acción inicial y limpieza.

### 6.5. Progreso y Superficies Pasivas
- **`M3LinearProgress`**: Ondas sinusoidales matemáticas calculadas mediante curvas cúbicas de Bézier ($y = 10 \pm 3.8\text{px}$, longitud de onda $\lambda = 28\text{px}$), con espacio normativo y punto terminal de parada a 100%.
- **`M3CircularProgress`**: Cálculo dinámico del perímetro ($C = 2\pi r \approx 126.92$) con soporte para estados determinados e indeterminados.
- **`M3Badge`**: 6x6dp para punto indicador o min-width 16dp / altura 16dp con tipografía Label Small (11sp) y truncamiento `max+`.
- **`M3Divider`**: Grosor de 1dp, color `outline-variant`, variantes `none`, `inset` (16dp) y `middle` (16dp a ambos lados).

---

## 7. Refactorización de Layouts y Superficies de Navegación

### 7.1. `MainLayoutComponent`
1. **Sustitución de Modales Ad-Hoc**:
   - Se eliminó el diálogo de preferencias implementado artesanalmente con `<div>` fijos, `backdrop-blur` ad-hoc y estilos `stone-*`.
   - Se integró formalmente [`M3DialogComponent`](file:///home/migattedev/Documentos/Sistemas/frontend/agenda-pomodoro/src/app/shared/ui/m3-dialog/m3-dialog.component.ts) con su slot `[m3-dialog-actions]`, [`M3SwitchComponent`](file:///home/migattedev/Documentos/Sistemas/frontend/agenda-pomodoro/src/app/shared/ui/m3-switch/m3-switch.component.ts) con área de toque de 48dp y [`M3ButtonComponent`](file:///home/migattedev/Documentos/Sistemas/frontend/agenda-pomodoro/src/app/shared/ui/m3-button/m3-button.component.ts) con variante `filled`.
2. **Purificación de Tokens**:
   - Se erradicaron los alias no estándar `zen-*` en favor de los tokens semánticos oficiales: `text-md-sys-on-surface`, `bg-md-sys-surface`, `bg-md-sys-surface-container-low` y `selection:bg-md-sys-primary/20`.

### 7.2. `LayoutSidebarComponent`
1. **Erradicación del Antipatrón `active:scale-95`**:
   - En la física de Material Design 3, una superficie no encoge ni deforma su plano dimensional cuando el usuario la presiona. En su lugar, el contacto proyecta un *Ripple* y una capa de estado de 12% de opacidad sin distorsionar la geometría del contenedor.
2. **State Layer en Enlaces y Dock**:
   - Cada enlace de navegación (tanto en barra lateral fija como en Dock flotante) incorpora [`M3StateLayerDirective`](file:///home/migattedev/Documentos/Sistemas/frontend/agenda-pomodoro/src/app/shared/ui/m3-state-layer/m3-state-layer.directive.ts), protegiendo la iconografía y el texto en la Capa 3 (`z-10 pointer-events-none`).
3. **Eliminación de Filtros de Brillo**:
   - Se reemplazó `hover:brightness-110` en los selectores de estilo por transiciones tonales M3 y directivas de interacción física.


