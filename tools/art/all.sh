#!/bin/bash
# The whole drawing list in the owner's review order, one picture at a time. Safe to stop and start again: finished pictures are skipped.
# People who look the same as someone else ("same" in words.json) aren't drawn twice.
cd "$(dirname "$0")/../.."
places() { tools/art/world.sh "${@/#/place:}"; }
tools/art/world.sh panel:{seals,crack,chamber,order,road,river,camp,north,lighthouse}
# 1 dojo and training places
places dojo kalari roda ruins road_miraKai road_miraDevika road_renOrin road_usa
# 2 the masters, region by region
places road_china road_korea road_thailand road_philippines road_indonesia road_france road_russia road_israel road_greece road_turkey
places road_mongolia road_senegal road_myanmar road_cambodia road_vietnam road_malaysia road_switzerland road_iceland road_mexico
places road_uk road_georgia road_uzbekistan road_iran road_portugal road_ethiopia road_nigeria
# 3 villains and commanders
places road_gatekeeper road_twinfang road_judge road_oathbreaker road_drummer road_regent road_colossus road_chainmaster road_marshal
places road_miraTuner road_renScout road_renCollector road_renArchive
# 4 special places and the last boss
places road_miraBell road_miraEcho road_renFerry road_sovereign
# ON HOLD: Kai's moves (tools/art/queue.sh). His hair changed on 30 December 2026 (0b09c0e on feature/kai-look), so they wait
# for his new model sheet, and the references in queue.sh and queue-karate.sh must point to it first.
tools/art/world.sh $(python3 -c 'import json; print(*["person:" + n for n in json.load(open("tools/art/words.json"))["people"]])')
tools/art/queue-corrections.sh
