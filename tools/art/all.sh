#!/bin/bash
# The whole drawing list in order, one picture at a time. Safe to stop and start again.
cd "$(dirname "$0")/../.."
tools/art/world.sh panel:{seals,crack,chamber,order,road,river,camp,north,lighthouse}
tools/art/world.sh person:kaen person:yoru place:kalari person:devran place:roda person:stranger place:ruins person:foe_china
tools/art/queue.sh
tools/art/queue-corrections.sh
