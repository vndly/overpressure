/**
 * The third mission's seabed, drawn by hand. 80 × 23 cells of 25 m: 2 km across and 575 m deep.
 *
 * Two reefs rise to the surface, so there is no safe way across: every crossing goes through the caves under them.
 * The west reef has a high tunnel, a mine at its mouth and a boulder the chart doesn't show on its floor, and a low
 * one that steps down into the warren between the reefs. The east reef has one tunnel, whose roof sags where the
 * chart doesn't show it, leaving a single cell of headroom. Methane lies on the western flats and on a bank before
 * the dock, lithium on ledges of the warren and on a rock arch in its middle, gold on the warren's floor and in the
 * low tunnel, platinum in a sump below the depth limit, and uranium in a pocket beyond a crawl from the sump.
 */
import type {MapLayout} from '@/game/mission_map'

export const HARRIER_WARREN: MapLayout = {
  name: 'Harrier warren',
  cellSize: 25,
  rows: [
    '..................#####.............................#####.......................',
    '..................######............................######......................',
    '..................#######...........................#######.....................',
    '..................########.........................########.....................',
    '.................#########*........................########.....................',
    '.................#########........................#########...*.................',
    '.................########...................*....##########............*........',
    '...............*.................................#########......................',
    '.A...................%........*...................########.....m..m........BBBB.',
    '....m..m...m.....########.........................########.*...#####.......BBBB.',
    '##############...########.l.........l..l.............%%.......######.......BBBB.',
    '##############...###########.......######....l..l.............######..*...######',
    '##############.......######........######....#############....######......######',
    '##############.......######....................#################################',
    '###################..######....................#################################',
    '###################.....................*.........##############################',
    '###################...g.....g....g.........g.g....##############################',
    '####################################...#########################################',
    '#################################............###################################',
    '###############################................#################################',
    '###############################.p...p...p...p..........#########################',
    '###################################################.u.u#########################',
    '################################################################################',
  ],
  zones: [
    {
      label: 'Methane flats',
      resource: 'methane',
      column: 3,
      row: 8,
      columns: 10,
      rows: 2,
    },
    {
      label: 'Methane bank',
      resource: 'methane',
      column: 62,
      row: 7,
      columns: 6,
      rows: 2,
    },
    {
      label: 'Lithium ledges',
      resource: 'lithium',
      column: 25,
      row: 9,
      columns: 25,
      rows: 3,
    },
    {
      label: 'Gold floor',
      resource: 'gold',
      column: 21,
      row: 15,
      columns: 25,
      rows: 2,
    },
    {
      label: 'Platinum sump',
      resource: 'platinum',
      column: 31,
      row: 19,
      columns: 15,
      rows: 2,
    },
    {
      label: 'Uranium pocket',
      resource: 'uranium',
      column: 51,
      row: 20,
      columns: 4,
      rows: 2,
    },
  ],
}
