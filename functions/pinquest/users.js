// The session cookie is scoped to /pinquest/club.
export function onRequestGet(){
 return new Response(null,{status:302,headers:{Location:"/pinquest/club/users","Cache-Control":"no-store"}});
}
