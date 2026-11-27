import { getConnectionDetails, getRecords, getRelatedIndex } from "./database";

export type GraphEdge = { id:string; from:string; to:string; relation:string; status:string };
export type DeskEdge = Pick<GraphEdge,"id"|"from"|"to"> & {
  relations: {fromId:string;toId:string;relation:string;reviewStatus:string}[];
};
export type Neighborhood = {network:GraphEdge[]; desk:DeskEdge[]};

function buildNeighborhoods() {
  const records = getRecords();
  const neighbors = getRelatedIndex(records);
  const chunks = new Map<string,Neighborhood>(records.map(record => [record.id,{network:[],desk:[]}]));
  const seen = new Set<string>();
  for (const record of records) {
    for (const other of neighbors.get(record.id) ?? []) {
      const id = [record.id,other.id].sort().join("|");
      if (seen.has(id)) continue;
      seen.add(id);
      const edge = {id,from:record.id,to:other.id,relation:other.relation,status:other.reviewStatus};
      chunks.get(edge.from)!.network.push(edge);
      if (edge.to !== edge.from) chunks.get(edge.to)!.network.push(edge);
    }
  }

  const pairs = new Map<string,DeskEdge>();
  for (const {fromId,toId,relation,reviewStatus} of getConnectionDetails()) {
    const [from,to] = [fromId,toId].sort();
    const id = from+"|"+to;
    let pair = pairs.get(id);
    if (!pair) {
      pair = {id,from,to,relations:[]};
      pairs.set(id,pair);
      chunks.get(from)!.desk.push(pair);
      if (from !== to) chunks.get(to)!.desk.push(pair);
    }
    pair.relations.push({fromId,toId,relation,reviewStatus});
  }
  return chunks;
}

let neighborhoods: ReturnType<typeof buildNeighborhoods> | undefined;
export function getNeighborhood(id:string) {
  neighborhoods ??= buildNeighborhoods();
  return neighborhoods.get(id);
}
