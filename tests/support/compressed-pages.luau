-- Permite comprobar en Lune las mallas y texturas comprimidas que recibe Studio.
local r=require("@lune/roblox")
local serde=require("@lune/serde")
local values={}
local abc="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/"
for i=1,64 do values[string.byte(abc,i)]=i-1 end
values[61]=0
r.implementMethod("EncodingService","Base64Decode",function(_,raw)
 local n=buffer.len(raw)
 assert(n%4==0)
 local pad=if buffer.readu8(raw,n-2)==61 then 2 elseif buffer.readu8(raw,n-1)==61 then 1 else 0
 local data=buffer.create(n/4*3-pad)
 for i=0,n-1,4 do
  local value=values[buffer.readu8(raw,i)]*262144+values[buffer.readu8(raw,i+1)]*4096
   +values[buffer.readu8(raw,i+2)]*64+values[buffer.readu8(raw,i+3)]
  local k=i/4*3
  buffer.writeu8(data,k,bit32.rshift(value,16))
  if k+1<buffer.len(data) then buffer.writeu8(data,k+1,bit32.rshift(value,8)) end
  if k+2<buffer.len(data) then buffer.writeu8(data,k+2,value) end
 end
 return data
end)
r.implementMethod("EncodingService","DecompressBuffer",function(_,raw,format)
 assert(format==r.Enum.CompressionAlgorithm.Zstd)
 return buffer.fromstring(serde.decompress("zstd",buffer.tostring(raw)))
end)

return true
