[English](README.md) · **Español** · [Português](README.pt.md)

# Mi Portafolio: dashboard local para Bitget

[![Invitame un café en cafecito.app](https://cdn.cafecito.app/imgs/buttons/button_5.svg)](https://cafecito.app/juanig88)

Si este repo te sirve, podés invitarme un café en [cafecito.app/juanig88](https://cafecito.app/juanig88). Me ayuda mucho a seguir investigando y publicando lo que aprendo.

App web que corre **solo en tu computadora** y muestra tus inversiones de Bitget (cuenta **Unificada / UTA**) con la **API oficial de solo lectura**. No opera, no mueve fondos y no manda tus datos a ningún servidor que no sea Bitget.

## Qué hace

- **Dashboard spot:** una fila por activo con fecha de 1ª y última compra, cantidad, precio actual, valor y ganancia en % y en USD. El costo se calcula por **promedio ponderado** y por **FIFO** (podés ver uno, el otro o los dos). La flecha ▸ despliega cada compra y venta.
- **Seguimiento de compra / venta:** cuánto se movió el precio desde tu última compra y tu última venta. Sirve para operar instrumentos volátiles: vender cuando sube, recomprar cuando baja y ver si cada operación te convino.
- **Órdenes abiertas:** tus compras y ventas pendientes (límite, TP/SL, trigger) con el precio objetivo, cuánto le falta al precio actual para llegar y cuánto ganarías si se ejecuta. Incluye también un **historial** de órdenes ejecutadas y canceladas.
- **Futuros** (USDT-M, USDC-M, Coin-M) y **Earn** (flexible y plazo fijo).
- **Recuperación:** si perdiste plata en otro lado (otro broker, una mala operación), seguí cuánto recuperaste con ganancias realizadas e intereses, cuánta plata nueva ingresás por mes y una proyección.
- **Workspace:** ventanas arrastrables y redimensionables con gráficos de TradingView y un link para abrir cada par en Bitget.
- **Acciones tokenizadas Reality** (rIONQ, rNVDA…), **compra rápida** e **IPO Prime**.
- **Historial local** en SQLite: la API de Bitget solo devuelve 90 días, así que la app va guardando tus operaciones para no perderlas.
- **Idiomas:** español, inglés y portugués, desde el menú 🌐 de arriba a la derecha.

---

## Instructivo de instalación

### 1. Instalar Node.js

Necesitás **Node.js 22.13 o superior**. Descargalo de <https://nodejs.org> (versión LTS) e instalalo con las opciones por defecto.

Para comprobarlo, abrí una terminal (PowerShell en Windows) y ejecutá:

```powershell
node -v
```

Tiene que mostrar `v22.13.0` o una versión mayor.

### 2. Obtener el proyecto

Copiá la carpeta del proyecto a tu computadora (o cloná el repositorio con git) y abrí una terminal dentro de ella.

### 3. Crear una API key de solo lectura en Bitget

1. Entrá a Bitget y andá a **Perfil → Gestión de API** (API Management).
2. Creá una API key nueva, de tipo **clave generada por el sistema** (HMAC).
3. **Passphrase:** elegí una contraseña para la key y **anotala**. Bitget no la vuelve a mostrar, y si la perdés tenés que crear otra key.
4. **Permisos:** marcá **solo lectura**. La app necesita leer:
   - Cuenta unificada (*UTA mgt. – read*): saldos y movimientos.
   - Trading unificado (*UTA trade – read*): historial de órdenes y posiciones.
   - Earn (lectura): productos de ahorro.
   **No** actives permisos de Trade (operar) ni Withdraw (retirar).
5. **IP (opcional, recomendado):** restringí la key a la IP pública de tu casa.
6. Al confirmar, Bitget muestra la **API Key** y la **Secret Key**. La Secret se muestra **una sola vez**: copiala en ese momento.

> Nunca compartas estas claves ni las pegues en chats, mails o capturas de pantalla.

### 4. Configurar el archivo `.env`

En la carpeta del proyecto, copiá `.env.example` con el nombre `.env`:

```powershell
Copy-Item .env.example .env
```

Abrí `.env` con un editor de texto y completalo:

| Variable | Obligatoria | Descripción |
|---|---|---|
| `BITGET_API_KEY` | Sí | La API Key de Bitget |
| `BITGET_API_SECRET` | Sí | La Secret Key de Bitget |
| `BITGET_API_PASSPHRASE` | Sí | La passphrase que elegiste al crear la key |
| `PORT` | No (3001) | Puerto local del backend |
| `SYNC_INTERVAL_MINUTES` | No (10) | Cada cuántos minutos sincronizar aunque no tengas la app abierta |
| `DUST_USD` | No (1) | Si lo que queda de un activo vale menos que esto en USD, se considera posición cerrada (restos que Bitget no deja vender) |

El archivo `.env` está en `.gitignore`: git no lo sube.

### 5. Instalar dependencias

```powershell
npm install
```

### 6. Verificar la conexión

```powershell
node --import tsx server/src/check.ts
```

Tenés que ver una lista de ✓. Si aparece un ✗, el mensaje dice qué falta: credenciales, permisos o IP no autorizada.

### 7. Levantar la app

```powershell
node scripts/dev.mjs
```

Abrí **<http://127.0.0.1:5173>** en el navegador. Para frenar la app, presioná `Ctrl + C` en la terminal.

> `npm run dev` y `npm run check` hacen lo mismo. Si al correrlos la terminal no muestra nada, usá los comandos con `node` de arriba (ver *Solución de problemas*).

---

## Uso

### Dashboard

- **Tarjetas de resumen:** patrimonio total, valor en spot y ganancias realizadas y no realizadas.
- **Tabla Spot:**
  - El selector **Prom. ponderado / FIFO / Ambos** cambia el método de costo.
  - **Mostrar cerradas** incluye los activos que ya vendiste.
  - La flecha ▸ despliega el detalle de cada operación: precio, costo con comisión, cuánto queda de esa compra (FIFO) y su ganancia.
  - Las columnas **Vs. op. anterior** y **Precio desde entonces** muestran cuánto ganaste con cada venta respecto de la compra previa, cuánto más barato recompraste, y cómo se movió el precio después.
- **Órdenes abiertas:** ordenadas de la más cercana a ejecutarse a la más lejana. **Todas / Compras / Ventas** filtra la lista. **Abiertas / Historial** cambia a tus órdenes ejecutadas y canceladas.
- **Seguimiento de compra / venta:** después de una venta, que el precio **baje** se muestra en verde (vendiste caro); si **sube**, en rojo.
- Los iconos de cada fila abren el gráfico en el workspace, lo agregan sin cambiar de pestaña, o abren el par en Bitget.

### Workspace

- Agregá gráficos escribiendo un par (por ejemplo `ETHUSDT`), eligiendo Spot o Perpetuo, o con los botones de **Mis activos**.
- Arrastrá cada ventana desde su barra superior y redimensionala desde la esquina. El layout se guarda en el navegador.
- **Ordenar** acomoda todo en grilla.
- Las acciones Reality se grafican con la acción subyacente (por ejemplo `IONQ`), porque TradingView no lista los pares Reality de Bitget.

### Recuperación

- La primera vez, cargá los datos de la cuenta donde perdiste: total depositado, total retirado y el saldo que quedó. Pérdida = depositado − retirado − saldo que quedó. También tu meta de aporte mensual.
- Estos datos se guardan solo en la base local (`data/`, fuera de git). **Editar** los cambia.

### Sincronización

- Al arrancar, y cada vez que el dashboard se refresca (si pasó más de 1 minuto), el backend descarga las operaciones nuevas.
- El botón **Sincronizar** fuerza la descarga al instante.
- Todo se guarda en `data/portfolio.db`. **No borres ese archivo**: tiene el historial que Bitget ya no devuelve pasados 90 días. Para hacer un backup, copialo.
- **Abrí la app al menos una vez cada ~89 días.** Cada sync retoma desde el anterior, así que el historial se acumula sin huecos. Si pasa más tiempo, las operaciones que ya salieron de la ventana de 90 días de Bitget no se pueden bajar por la API (sí desde la web de Bitget, como CSV).

### Idioma

Menú 🌐 arriba a la derecha: **ES / EN / PT**. La elección queda guardada en el navegador.

---

## Guía de indicadores: cómo leer cada dato

### Colores

| Color | En general | Excepción |
|---|---|---|
| 🟢 Verde | Ganancia o movimiento a favor | En "Desde la venta", verde significa que el precio **bajó** después de vender: vendiste caro |
| 🔴 Rojo | Pérdida o movimiento en contra | En "Desde la venta", rojo significa que el precio **subió** después de vender: vendiste antes de tiempo |
| 🟡 Ámbar | Aviso: algo no cierra del todo (saldo sin historial, conversión aproximada, error de sincronización) | — |
| Gris | Sin datos o valor cero | — |

### Tarjetas de resumen

| Tarjeta | Qué significa |
|---|---|
| **Patrimonio total** | Todo lo que tenés en Bitget en USD: cuenta de trading (UTA) + cuenta Funding + Earn |
| **Activos en spot** | Valor actual de tus activos que no son stablecoins. Abajo, cuánto tenés en stablecoins (USDT, USDC…) |
| **P&L no realizado spot** | Cuánto ganarías o perderías si vendieras **ahora** todo lo que tenés. Cambia con el precio |
| **P&L realizado spot** | Lo que ya ganaste o perdiste con ventas hechas. Queda fijo |
| **Futuros / Earn** | Arriba, la ganancia no realizada de tus posiciones de futuros abiertas. Abajo, el valor en Earn y los intereses cobrados |

Las tarjetas de P&L muestran el método elegido (promedio ponderado o FIFO). Con **Ambos**, el valor FIFO aparece debajo.

Al lado de cada monto ves el **%**, y debajo la **base** sobre la que se calcula (ej.: "% sobre US$ 1.000,00: lo que pagaste por lo que tenés hoy"). No realizado = ganancia ÷ costo de lo que todavía tenés; realizado = ganancia ÷ costo de lo que vendiste; futuros = ganancia ÷ margen de la posición. El mismo % realizado aparece por activo en el detalle spot y en el seguimiento de compra / venta.

### Tabla Spot (una fila por activo)

| Columna | Qué significa |
|---|---|
| **Activo** | La moneda o acción. La etiqueta **Acción** marca las acciones tokenizadas Reality. Abajo, la variación del precio en las últimas 24 h |
| **1ª compra / Últ. compra** | Fecha y hora de tu primera y de tu última compra de ese activo |
| **Cantidad** | Lo que tenés hoy en todas tus cuentas. Si aparece un aviso ámbar, pasá el mouse para ver el detalle |
| **Precio actual** | Último precio de mercado en USD |
| **Valor** | Cantidad × precio actual |
| **Precio prom.** | Tu costo por unidad con el método de promedio ponderado, comisiones incluidas |
| **P&L (prom.)** | Ganancia no realizada en USD y en % con ese costo |
| **Precio FIFO / P&L (FIFO)** | Lo mismo, pero con el costo de las compras que todavía no vendiste según FIFO |
| **Acciones** | Abrir el gráfico en el workspace, agregarlo sin cambiar de pestaña, o abrir el par en Bitget |

**Avisos ámbar en "Cantidad":**
- **"X sin costo":** tenés más de lo que explica tu historial de compras (depósitos, compras anteriores a la app, etc.). La ganancia se calcula solo sobre lo que tiene costo conocido.
- **"hist: X":** según tu historial deberías tener más de lo que tenés (por un retiro, una transferencia o una comisión cobrada aparte).
- **"Funding / Earn / Trading":** el saldo está repartido entre varias cuentas.

**Promedio ponderado y FIFO:** solo dan distinto cuando compraste el mismo activo varias veces a precios distintos y vendiste una parte. El promedio ponderado usa el costo medio de todas tus compras. FIFO considera que vendés primero lo que compraste primero.

### Detalle de operaciones (flecha ▸)

Arriba se muestran el **Realizado** (por los dos métodos) y el **Costo abierto**, que es cuánto pagaste por lo que todavía tenés.

| Columna | Qué significa |
|---|---|
| **Fecha / Tipo** | Cuándo fue y si fue compra o venta |
| **Par / origen** | El par operado y de dónde salió: **Spot** (libro de órdenes), **Compra rápida** (desde Funding) o **IPO Prime** |
| **Cantidad** | Unidades compradas (netas de comisión) o vendidas |
| **Precio ejec.** | Precio al que se ejecutó, en la moneda de cotización |
| **Costo/unid. USD** | Lo que te costó (o te pagaron) cada unidad, comisión incluida. ≈ indica conversión aproximada a USD |
| **Total USD / Comisión** | Monto total de la operación y la comisión pagada |
| **Vs. op. anterior** | En una **venta**, cuánto más caro vendiste respecto de tu compra anterior: positivo es bueno. En una **compra**, cuánto más barato recompraste respecto de tu venta anterior: negativo es bueno |
| **Precio desde entonces** | Cuánto se movió el precio desde esa operación hasta ahora |
| **Restante (FIFO)** | Cuánto de esa compra sigue en tu poder (0 si ya la vendiste) |
| **Ganancia** | En una compra con saldo restante, su ganancia no realizada. En una venta, la ganancia que realizaste (FIFO; pasá el mouse para ver el promedio ponderado) |

### Seguimiento de compra / venta

Pensado para operar en ciclos: comprar, vender en una suba, recomprar en una baja.

| Columna | Qué significa |
|---|---|
| **Última compra** | Precio y fecha de tu compra más reciente. En negrita si fue tu última operación |
| **Desde la compra** | Cuánto subió (verde) o bajó (rojo) el precio desde esa compra |
| **Última venta** | Precio y fecha de tu venta más reciente |
| **Desde la venta** | Cuánto se movió el precio desde que vendiste. **Verde = bajó** (buena venta, posible recompra más barata). **Rojo = subió** |
| **Lectura** | Resumen según tu última operación: "Bajó X% desde tu venta", "Arriba X% desde tu compra", etc. |
| **Realizado** | Ganancia total ya realizada con ese activo (FIFO) |

**Ejemplo de lectura:** comprás A a 100 y vendés a 110. "Vs. op. anterior" de la venta muestra **+10%** (ganaste 10% en ese ciclo). Si después A baja a 90, "Desde la venta" muestra **−18,18%** en verde: está 18% más barato que cuando vendiste. Si recomprás a 90, esa compra muestra en "Vs. op. anterior" **−18,18%**: volviste a entrar 18% más barato que tu venta.

La app no da recomendaciones: muestra los números para que decidas vos.

### Órdenes abiertas

Tus órdenes pendientes, primero las más cercanas a ejecutarse. Incluye órdenes límite, take profit / stop loss y órdenes trigger (spot y futuros).

| Columna | Qué significa |
|---|---|
| **Orden** | Activo, lado (**Compra** / **Venta**), tipo de orden y par |
| **Precio objetivo** | Precio límite de la orden (o precio de disparo en TP/SL/trigger) |
| **Precio actual** | Último precio operado del par |
| **Falta** | Cuánto tiene que moverse el precio para llegar al objetivo: **↗ +12%** = tiene que subir 12%, **↘ −5%** = tiene que bajar 5%. **Alcanzado** = el precio ya tocó el objetivo |
| **Avance** | Cuánto recorrió el precio desde la referencia hasta el objetivo. 0% = en la referencia, 100% = en el objetivo. En rojo = se movió para el otro lado |
| **Referencia** | Venta: tu **costo promedio**. Compra: el precio de tu **última venta** (o el costo promedio si nunca vendiste). Futuros: precio de **entrada** de la posición |
| **Objetivo vs. ref.** | Venta: ganancia % si se ejecuta (verde = por encima de tu costo). Compra: cuánto más barato que tu última venta (verde = más barato) |
| **Ganancia al objetivo** | Solo ventas spot: ganancia estimada en USD vs. costo promedio si se ejecuta (sin comisiones) |
| **Cantidad** | Tamaño de la orden; "Cubre X%" = qué parte de tu tenencia cerraría la venta |
| **Valor al objetivo** | Cantidad × precio objetivo |

**Ejemplo:** compraste A a 100 y pusiste una venta a 120. Con el precio en 110, "Falta" muestra **+9,09%**, "Avance" **50%** (de 100 a 120), "Objetivo vs. ref." **+20%** y "Ganancia al objetivo" los USD que ganarías.

### Historial de órdenes

En el panel de órdenes, elegí **Historial** para ver las órdenes cerradas, la última primero. Sirve para recuperar los datos de una orden que cancelaste sin querer. Podés filtrar por **Canceladas / Ejecutadas** y por **Compras / Ventas**.

| Columna | Qué significa |
|---|---|
| **Estado** | **Ejecutada**, **Cancelada** (no se ejecutó nada) o **Parcial y cancelada**. El filtro **Canceladas** incluye las parciales |
| **Precio de la orden** | El precio que pusiste. Vacío en las órdenes a mercado |
| **Precio ejecutado** | Precio promedio al que se ejecutó, si se ejecutó algo |
| **Cantidad** | Tamaño de la orden |
| **Distancia hoy** | Cuánto tendría que moverse el precio actual para llegar al precio de esa orden |
| **Creada / Cerrada** | Cuándo la pusiste y cuándo se ejecutó o se canceló |

- Las órdenes se guardan en la base local en cada sincronización, así que una recién cancelada puede tardar uno o dos minutos en aparecer (o apretá **Sincronizar**).
- La primera sincronización pide hasta 89 días. El panel muestra las últimas 300 órdenes; en la base quedan todas.
- No incluye las TP/SL, trigger y demás órdenes de estrategia canceladas, ni las operaciones de compra rápida e IPO Prime, que no son órdenes del libro.

### Futuros

| Columna | Qué significa |
|---|---|
| **Contrato** | Par, dirección (Long = apostás a la suba, Short = a la baja), apalancamiento y modo de margen (cruzado o aislado) |
| **Apertura** | Cuándo se abrió la posición |
| **Tamaño** | Tamaño de la posición en la moneda base |
| **Precio entrada / Precio marca** | Tu precio promedio de entrada y el precio de referencia que Bitget usa para calcular P&L y liquidación |
| **Liquidación** | Precio al que Bitget cerraría la posición por falta de margen. Cuanto más cerca del precio marca, más riesgo |
| **Margen** | Garantía asignada a la posición |
| **P&L no realizado** | Ganancia o pérdida actual de la posición, en monto y en % (la tasa de ganancia que informa Bitget) |

En el detalle (▸) aparecen el P&L ya realizado de la posición, el funding acumulado (pagos periódicos entre longs y shorts) y cada ejecución.

### Earn

| Columna | Qué significa |
|---|---|
| **Tipo** | Flexible (podés rescatar cuando quieras) o plazo fijo |
| **Cantidad / Valor** | Cuánto tenés depositado y su valor en USD |
| **APY actual** | Rendimiento anual estimado |
| **Interés ayer / Interés total** | Lo que ganaste ayer y desde que suscribiste |

---

### Pestaña Recuperación

| Contador | Qué significa |
|---|---|
| **Recuperado: ganancias realizadas + no realizadas** | El número grande es el total: realizado + no realizado. La barra lo separa en dos colores: **verde = realizado** (ganancia spot ya asegurada vendiendo, FIFO con comisiones, + PnL de futuros cerrados menos comisiones + intereses de Earn; queda fijo) y **amarillo = no realizado**. Pasá el mouse por cada color (o por su leyenda) para verlo por separado. La plata que depositás no cuenta como "recuperada". **Falta recuperar** usa el total; entre paréntesis, lo que faltaría contando solo lo vendido |
| **Falta recuperar** | Pérdida − recuperado |
| **No realizado (si vendieras hoy)** | Ganancia de lo que todavía tenés (spot FIFO + futuros abiertos). Se mueve con el precio y puede quedar negativa. Recién queda asegurada cuando vendés. Cuando realizado + no realizado alcanza la pérdida, la tarjeta te avisa que vendiendo todo hoy la recuperarías completa |
| **Cartera vs. lo perdido** (informativo) | Valor actual de la cartera contra la pérdida, contando la plata que vas ingresando. Abajo: aportes netos (depósitos − retiros en Bitget) y ganancia total (cartera − aportes, realizada y no realizada) |
| **Aportes por mes** | Depósitos y retiros de Bitget de cada mes, contra tu meta mensual (✓ = cumplida). No cuenta los pases entre tus propias cuentas de Bitget |
| **Proyección** | Meses hasta que (a) las ganancias cubren la pérdida y (b) la cartera vale lo que perdiste, suponiendo que aportás tu meta mensual y que la cartera rinde todos los meses el % que escribís. Es una cuenta, no una predicción: los rendimientos reales varían y pueden ser negativos |
| **Evolución** | Gráfico día a día de aportes netos, valor de la cartera y recuperado, con la pérdida como línea punteada. **Ver como tabla** muestra los mismos valores |
| **Ganancia no realizada** (gráfico) | Ganancia no realizada día a día. Puede quedar por debajo de cero |
| **Ganancia consolidada** (gráfico) | Consolidado vs. realizado, día a día: la distancia entre las dos líneas es la ganancia no realizada |

**Ejemplo:** perdiste 1.000 (depositaste 1.500, retiraste 450 y quedaron 50). Después ganás 30 vendiendo con ganancia: "Recuperado" muestra 30 de 1.000 (3%) y faltan 970. Si además depositás 200, "Cartera vs. lo perdido" sube 200, pero "Recuperado" sigue en 30.

- Aportes y recuperado se arman con todo el historial local. Bitget no da el valor histórico de la cartera, así que la línea de cartera empieza el primer día que corre esta versión de la app y suma una foto por día. Lo mismo pasa con las líneas de no realizado y consolidado.
- Los intereses de Earn se suman en el último día del gráfico, porque Bitget los informa como total acumulado y no por pago.

## Cómo se calculan los números

- Las compras salen de dos fuentes:
  - Los **fills del libro de órdenes spot**.
  - Los **movimientos de la cuenta Funding** (compra rápida, convert, acciones Reality e IPO Prime). Cada uno se empareja con su pago en stablecoin.
- Las ejecuciones de una misma orden cuentan como una sola compra, con su precio promedio.
- **Comisiones:** si se cobran en la moneda comprada, reducen la cantidad recibida. Si se cobran en otra moneda (USDT, BGB), se suman al costo.
- USDT, USDC y otras stablecoins se toman como 1 USD. En pares con otra cotización (por ejemplo ETH/BTC), la conversión usa el precio actual y se marca con ≈.
- **Promedio ponderado:** las ventas no cambian el costo unitario del resto.
- **FIFO:** cada venta consume primero las compras más antiguas.
- Si tenés más saldo del que explica el historial (depósitos, compras de hace más de 90 días, etc.), se indica como "sin costo" y la ganancia se calcula solo sobre lo registrado.

---

## Solución de problemas

| Problema | Solución |
|---|---|
| `npm run …` no muestra nada y termina | Tu terminal no tiene definida la variable `ComSpec`. Usá `node scripts/dev.mjs` y `node --import tsx server/src/check.ts`, o abrí una terminal nueva de PowerShell. |
| "Faltan variables en el archivo .env" | Revisá que `.env` exista en la carpeta raíz y que las tres variables `BITGET_…` estén completas. |
| ✗ en la verificación con error de firma o de key | Revisá que key, secret y passphrase sean de la misma API key y no tengan espacios. Si restringiste por IP, verificá que tu IP pública no haya cambiado. |
| ✗ con error de permisos | La key necesita lectura de cuenta unificada, de trading unificado y de Earn. |
| Una compra nueva no aparece | Esperá 1 minuto o tocá **Sincronizar**. |
| Un activo vendido sigue figurando en cartera | Seguramente quedó un resto mínimo. Ajustá `DUST_USD` en `.env` y reiniciá la app. |
| El gráfico no carga | TradingView necesita conexión a internet. Algunos símbolos poco comunes no existen en TradingView. |

---

## Seguridad

- El backend escucha solo en `127.0.0.1`: no es accesible desde otras computadoras de tu red.
- Usá siempre una API key **de solo lectura** y, si podés, restringida por IP.
- Tus claves están solo en `.env`, que git no sube.

## Estructura del proyecto

```
server/   Backend (Fastify + TypeScript): cliente firmado de la API v3 de Bitget, sincronización a SQLite y cálculos
web/      Frontend (React + Vite + Tailwind): dashboard, workspace e idiomas (web/src/i18n.tsx)
scripts/  dev.mjs, que levanta backend y frontend juntos
data/     Base SQLite local (no se sube a git)
```

Para agregar o corregir textos, editá los diccionarios en `web/src/i18n.tsx`. El español es la referencia, y el inglés y el portugués tienen que tener exactamente las mismas claves (TypeScript lo verifica).
