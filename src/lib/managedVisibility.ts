/** Hidden rows are masks, not public copies of unpublished editorial content. */
type ManagedRow={id:string;isDeleted?:boolean;isPublished?:boolean};
export function publicManagedRows<T extends ManagedRow>(rows:readonly T[]):(T|{id:string;isDeleted:true})[]{
 return rows.filter(row=>row&&typeof row.id==="string"&&row.id.length>0).map(row=>row.isDeleted||row.isPublished===false?{id:row.id,isDeleted:true}:row);
}
