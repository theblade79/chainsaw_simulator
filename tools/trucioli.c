// Piastrella di trucioli veri (scaglie arricciate, non granelli): colore, normale, rango (ordine d'arrivo).
// Il truciolo col rango più basso si vede intero anche da solo: è disegnato per ultimo, sopra gli altri.
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#define N 1024
static const float TILE=0.24f; // m
static float C[N][N][3],H[N][N]; static float NX[N][N],NY[N][N]; static unsigned char R[N][N];
static unsigned long long s=88172645463325252ULL; static float rnd(){s^=s<<13;s^=s>>7;s^=s<<17;return (float)((s>>11)*(1.0/9007199254740992.0));}
static float cl(float v,float a,float b){return v<a?a:v>b?b:v;}
int main(){
  int M=15000; float px=N/TILE;
  for(int y=0;y<N;y++)for(int x=0;x<N;x++){C[y][x][0]=.20;C[y][x][1]=.13;C[y][x][2]=.075;R[y][x]=255;}
  for(int k=0;k<M;k++){
    float rank=1-(k+.5f)/M; // l'ultimo disegnato ha rango 0
    float u=rnd(),L,W; int bark=rnd()<.045, sl=rnd()<.13;
    // lunghezza 3-14 mm (quasi tutti 4-8), larghezza fino a mezzo solco (4,2 mm); schegge sottili; corteccia
    L=.0028f+.0060f*powf(u,1.4f)+(rnd()<.10?.005f*rnd():0); W=fminf(L*.95f,.0018f+.0026f*rnd());
    if(sl){L=.005f+.009f*rnd();W=.0006f+.0008f*rnd();}
    if(bark){L=.004f+.010f*rnd()*rnd();W=L*(.45f+.4f*rnd());}
    float cx=rnd()*N,cy=rnd()*N,a=rnd()*6.2831853f,ca=cosf(a),sa=sinf(a),hl=L*px/2,hw=W*px/2;
    float curl=(bark||sl?.3f:1.f)*(.5f+1.3f*rnd()), ph=(rnd()-.5f)*.9f, tilt=(rnd()-.5f)*.5f; // arco del ricciolo, posa
    float tone=.74f+.40f*rnd(), warm=rnd(), e1=rnd()*6.28f,e2=rnd()*6.28f, taper=.35f*(rnd()-.5f), slant=(rnd()-.5f)*.8f;
    float col[3];
    if(bark){float b=.6f+.8f*rnd();col[0]=.205f*b;col[1]=.092f*b;col[2]=.048f*b;}
    else {float w=warm<.12f?1:warm<.3f?.4f:0; col[0]=.70f*tone;col[1]=(.560f-.10f*w)*tone;col[2]=(.375f-.14f*w)*tone;}
    int r=(int)(hypotf(hl,hw)+2);
    for(int dy=-r;dy<=r;dy++)for(int dx=-r;dx<=r;dx++){
      float X=dx-(cx-floorf(cx)),Y=dy-(cy-floorf(cy)),p=(X*ca+Y*sa)/hl,q=(-X*sa+Y*ca)/hw;
      float w=1+taper*p+.13f*sinf(p*5+e1)+.07f*sinf(p*13+e2), l=1+slant*.25f*q+.10f*sinf(q*7+e2);
      float in=fminf((l-fabsf(p))*hl,(w-fabsf(q))*hw); if(in<=0)continue;
      int x=((int)floorf(cx)+dx+N*4)%N,y=((int)floorf(cy)+dy+N*4)%N;
      float cov=cl(in,0,1);
      // nastro arricciato: la normale gira lungo la lunghezza; striature delle fibre di traverso
      float th=curl*p+ph, nl=sinf(th), nw=tilt, nz=cosf(th); if(nz<.25f)nz=.25f;
      float fib=1+.10f*sinf(q*9+e1+p*1.2f)+.05f*sinf(q*23+e2), edge=in<1.2f?.86f:1.f;
      float sh=(.62f+.38f*nz)*fib*edge;
      for(int c=0;c<3;c++)C[y][x][c]=C[y][x][c]*(1-cov)+col[c]*sh*cov;
      if(cov>.5f){NX[y][x]=nl*ca-nw*sa;NY[y][x]=nl*sa+nw*ca;R[y][x]=(unsigned char)(rank*250);}
    }
    // ombra sotto il truciolo sugli strati già disegnati: appena fuori dal bordo, dalla parte opposta alla luce
    // (si fa scurendo prima: qui basta un alone attorno)
    int r2=r+4; for(int dy=-r2;dy<=r2;dy++)for(int dx=-r2;dx<=r2;dx++){
      float X=dx-(cx-floorf(cx)),Y=dy-(cy-floorf(cy)),p=(X*ca+Y*sa)/hl,q=(-X*sa+Y*ca)/hw,ox=(fabsf(p)-1)*hl,oy=(fabsf(q)-1)*hw,o=hypotf(fmaxf(ox,0),fmaxf(oy,0));
      if((ox<=0&&oy<=0)||o>4)continue; int x=((int)floorf(cx)+dx+N*4)%N,y=((int)floorf(cy)+dy+N*4)%N; float f=1-.30f*(1-o/4);
      for(int c=0;c<3;c++)C[y][x][c]*=f; }
  }
  fwrite(C,1,sizeof C,stdout);fwrite(NX,1,sizeof NX,stdout);fwrite(NY,1,sizeof NY,stdout);fwrite(R,1,sizeof R,stdout);
}
