import zlib,struct
def png(w,h,px):
    raw=b''.join(b'\x00'+bytes(px[y*w*4:(y+1)*w*4]) for y in range(h))
    def chunk(t,d): 
        c=struct.pack('>I',len(d))+t+d; return c+struct.pack('>I',zlib.crc32(t+d)&0xffffffff)
    return (b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',w,h,8,6,0,0,0))
            +chunk(b'IDAT',zlib.compress(raw,9))+chunk(b'IEND',b''))
def render(N):
    S=3; n=N*S
    px=bytearray(n*n*4)
    cx=cy=n/2; hw=n*0.47; r=n*0.21
    ax,ay,bx,by,cxx,cyy=0.40*n,0.29*n,0.40*n,0.71*n,0.73*n,0.50*n
    def inside_rr(x,y):
        dx=abs(x-cx); dy=abs(y-cy)
        if dx>hw or dy>hw: return False
        if dx<=hw-r or dy<=hw-r: return True
        return (dx-(hw-r))**2+(dy-(hw-r))**2<=r*r
    def inside_tri(x,y):
        d1=(x-bx)*(ay-by)-(ax-bx)*(y-by)
        d2=(x-cxx)*(by-cyy)-(bx-cxx)*(y-cyy)
        d3=(x-ax)*(cyy-ay)-(cxx-ax)*(y-ay)
        return not ((d1<0 or d2<0 or d3<0) and (d1>0 or d2>0 or d3>0))
    for y in range(n):
        for x in range(n):
            R=G=B=A=0
            if inside_rr(x+0.5,y+0.5):
                if inside_tri(x+0.5,y+0.5): R,G,B=255,255,255
                else: R,G,B=255,59,92
                A=255
            i=(y*n+x)*4; px[i:i+4]=bytes((R,G,B,A))
    # downsample
    out=bytearray(N*N*4)
    for y in range(N):
        for x in range(N):
            rs=gs=bs=as_=0
            for yy in range(S):
                for xx in range(S):
                    i=((y*S+yy)*n+(x*S+xx))*4
                    rs+=px[i];gs+=px[i+1];bs+=px[i+2];as_+=px[i+3]
            o=(y*N+x)*4; k=S*S
            out[o:o+4]=bytes((rs//k,gs//k,bs//k,as_//k))
    return png(N,N,out)
for s in (512,192,180):
    open(f'icon-{s}.png','wb').write(render(s)); print('icon',s)
