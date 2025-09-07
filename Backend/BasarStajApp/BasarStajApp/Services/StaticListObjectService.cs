using BasarStajApp.Models;
using BasarStajApp.Models.Dtos;
using BasarStajApp.Models.Entity;
using BasarStajApp.Resources;
using BasarStajApp.Helpers;
using NetTopologySuite.Geometries;
using System.Collections.Concurrent;

namespace BasarStajApp.Services
{
    public class StaticListObjectService : IObjectService
    {
        private static readonly ConcurrentBag<MyGeometry> _list = new();
        private static int _nextId = 1;

        private static bool IsValidGeom(Geometry geom)
        {
            if (geom is null) return false;
            return geom is Point || geom is LineString || geom is Polygon;
        }

        private static PointDto ToDto(MyGeometry entity)
        {
            return new PointDto
            {
                Name = entity.Name,
                WKT = WktConverter.ToWkt(entity.WKT)
            };
        }

        public ApiResponse<List<MyGeometry>> GetAll()
        {
            try
            {
                return new ApiResponse<List<MyGeometry>>(true, Messages.AllPointListed, _list.ToList());
            }
            catch (Exception ex)
            {
                return new ApiResponse<List<MyGeometry>>(false, ex.Message);
            }
        }

        public ApiResponse<MyGeometry> GetById(int id)
        {
            try
            {
                var found = _list.FirstOrDefault(x => x.Id == id);
                if (found is null) return new ApiResponse<MyGeometry>(false, Messages.PointNotFound);
                return new ApiResponse<MyGeometry>(true, Messages.PointFound, found);
            }
            catch (Exception ex)
            {
                return new ApiResponse<MyGeometry>(false, ex.Message);
            }
        }

        public ApiResponse<PointDto> Add(PointDto dto)
        {
            try
            {
                var geom = WktConverter.ToGeometry(dto.WKT);
                if (!IsValidGeom(geom))
                    return new ApiResponse<PointDto>(false, Messages.InvalidData);

                var entity = new MyGeometry { Id = _nextId++, Name = dto.Name, WKT = geom };
                _list.Add(entity);

                return new ApiResponse<PointDto>(true, Messages.PointAdded, ToDto(entity));
            }
            catch
            {
                return new ApiResponse<PointDto>(false, Messages.InvalidData);
            }
        }

        public ApiResponse<PointDto> Update(int id, PointDto dto)
        {
            try
            {
                var existing = _list.FirstOrDefault(p => p.Id == id);
                if (existing is null)
                    return new ApiResponse<PointDto>(false, Messages.PointNotFound);

                var geom = WktConverter.ToGeometry(dto.WKT);
                if (!IsValidGeom(geom))
                    return new ApiResponse<PointDto>(false, Messages.InvalidData);

                existing.Name = dto.Name;
                existing.WKT = geom;

                return new ApiResponse<PointDto>(true, Messages.PointUpdated, ToDto(existing));
            }
            catch
            {
                return new ApiResponse<PointDto>(false, Messages.InvalidData);
            }
        }

        public ApiResponse<MyGeometry> Delete(int id)
        {
            try
            {
                var existing = _list.FirstOrDefault(x => x.Id == id);
                if (existing is null) return new ApiResponse<MyGeometry>(false, Messages.PointNotFound);

                var newList = _list.Except(new[] { existing }).ToList();
                while (!_list.IsEmpty) _list.TryTake(out _);
                foreach (var item in newList) _list.Add(item);

                return new ApiResponse<MyGeometry>(true, Messages.PointDeleted, existing);
            }
            catch (Exception ex)
            {
                return new ApiResponse<MyGeometry>(false, ex.Message);
            }
        }

        public ApiResponse<List<PointDto>> AddRange(List<PointDto> dtos)
        {
            try
            {
                var added = new List<MyGeometry>();
                foreach (var dto in dtos)
                {
                    var geom = WktConverter.ToGeometry(dto.WKT);
                    if (!IsValidGeom(geom))
                        return new ApiResponse<List<PointDto>>(false, Messages.InvalidData);

                    var entity = new MyGeometry { Id = _nextId++, Name = dto.Name, WKT = geom };
                    _list.Add(entity);
                    added.Add(entity);
                }

                return new ApiResponse<List<PointDto>>(true, Messages.AllPointAdded,
                    added.Select(ToDto).ToList());
            }
            catch
            {
                return new ApiResponse<List<PointDto>>(false, Messages.InvalidData);
            }
        }

        public Task AddEntityAsync(MyGeometry entity)
        {
            entity.Id = _list.Count + 1;
            _list.Add(entity);
            return Task.CompletedTask;
        }

        public MyGeometry GetEntityById(int id)
        {
            return _list.FirstOrDefault(x => x.Id == id);
        }

        public Task UpdateEntityAsync(MyGeometry entity)
        {
            var existing = _list.FirstOrDefault(x => x.Id == entity.Id);
            if (existing != null)
            {
                existing.Name = entity.Name;
                existing.WKT = entity.WKT;
                existing.ImagePaths = entity.ImagePaths;
            }
            return Task.CompletedTask;
        }

        public Task<(List<MyGeometry> Items, int TotalCount)> GetPagedAsync(int page, int pageSize)
        {
            var totalCount = _list.Count;
            var paged = _list.Skip((page - 1) * pageSize).Take(pageSize).ToList();
            return Task.FromResult((paged, totalCount));
        }


        public bool TryParseGeometry(string wkt, out Geometry geom)
        {
            try
            {
                var reader = new NetTopologySuite.IO.WKTReader();
                geom = reader.Read(wkt);
                return true;
            }
            catch
            {
                geom = null;
                return false;
            }
        }
    }
}
