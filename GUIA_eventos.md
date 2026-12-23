# Cómo editar eventos y frases

## Archivos
| Archivo | Contenido |
|---|---|
| `data/eventos_juego.csv` | Eventos nuevos (uno por fila) |
| `data/eventos.csv` | Tu hoja anterior: sigue funcionando y admite las columnas nuevas |
| `data/frases.csv` | Frases de redes |

Vale CSV con `,` (Google Sheets) o con `;` (Excel en español) en estos tres archivos. Guarda en **UTF-8**.

## Columnas de eventos
| Columna | Qué es | Ejemplo |
|---|---|---|
| `id` | Nombre único | `huelga_medicos` |
| `probabilidad` | % **cada semana**. Vacío = 2. **0 = solo encadenado** | `5` |
| `descanso` | Semanas antes de repetirse (vacío = 20) | `40` |
| `tema` | `energia` `corrupcion` `transporte` `territorial` `sanidad` `campo` `clima` `economia` `vivienda` `educacion` `seguridad` `europa` `social` | `sanidad` |
| `categoria` `titulo` `descripcion` | Textos. Admiten `{PRESIDENTE}` `{PARTIDO}` `{CCAA}` `{MINISTRO}` | |
| `condicion` | Todas deben cumplirse, unidas con `&` | `tension>55&dinero>=500` |
| `ccaa` | Comunidades posibles, separadas por `/` | `Galicia/Asturias` |
| `optA_label` `optA_fx` `optA_req` | Texto, efectos y requisito. Igual con `B` y `C` | |

**Probabilidad:** solo cuenta si se cumple la condición y ha pasado el descanso. Si salen varios la misma semana, se elige uno al azar. Con 100 sale en cuanto puede.

## Condiciones y requisitos
| Clave | Significado |
|---|---|
| `pop` `tension` `dinero` `pib` `paro` `inf` `deuda` `prima` `week` | Indicadores |
| `carisma` `economia` `negociacion` `firmeza` `credibilidad` `ue` | Presidente |
| `riesgo` | Mayor riesgo UCO de tus ministros |
| `fuerza` | Fuerza de la oposición |
| `ministerio:vivienda` / `sinministerio:vivienda` | Existe o no esa cartera (solo en `condicion` y `req`) |

En `optA_req` usa `>=`, por ejemplo `negociacion>=60`.

## Repercusiones (`fx`), separadas por espacios
| Efecto | Qué hace |
|---|---|
| `pop` `tension` | Apoyo y tensión |
| `dinero` `pib` `paro` `inf` `deuda` `deficit` `prima` | Economía (`deficit` positivo = mejora) |
| `ue` `credibilidad` `carisma` `economia` `negociacion` `firmeza` `resiliencia` | Presidente |
| `rel_PNV:8` | Relación con un partido (afecta a votaciones e investidura) |
| `ccaa_apoyo` `ccaa_tension` | Solo en la comunidad del evento |
| `oposicion` | Fuerza del líder opositor |
| `acciones:-1` | Quita o da acciones esta semana |
| `irpf` `iva` `soc` `san` `def` | Mueve los presupuestos |
| `cesarMinistro:1` | Cesa al ministro del evento |
| `later:ID@3:60` | Lanza el evento `ID` en 3 semanas con un 60 % de probabilidad |

Ejemplo:
```
pop:2 dinero:-600 rel_SUMAR:5 ccaa_apoyo:3 later:TRACTORADA@3:40
```

## Frases
| Columna | Valores |
|---|---|
| `perfil` | `ciudadano` `aliado` `hostil` `humorista` `periodista` `sindicato` `oposicion` `bulo` |
| `tono` | `apoyo` `critica` |
| `tema` | Vacío = vale para todo |
| `texto` | Admite `{PRESIDENTE}` `{PARTIDO}` `{CCAA}` |

`frases.csv` y `eventos_juego.csv` **sustituyen** al contenido incluido: añade filas sobre los que te doy, no empieces uno vacío.
