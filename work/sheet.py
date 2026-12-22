import sys
from PIL import Image
o=sys.argv[1];n=int(sys.argv[2]);w=int(sys.argv[3]);I=[Image.open(f) for f in sys.argv[4:]];h=max(int(i.height*w/i.width) for i in I)
S=Image.new('RGB',(n*w,-(-len(I)//n)*h))
for k,i in enumerate(I): S.paste(i.resize((w,int(i.height*w/i.width))),(k%n*w,k//n*h))
S.save(o,quality=88)
