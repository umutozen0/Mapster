using BasarStajApp.Models.Entity;
using NetTopologySuite.Geometries;
using Npgsql;
using NpgsqlTypes;

namespace BasarStajApp.Data
{
    public class PointRepository
    {
        private readonly NpgsqlDataSource _dataSource;

        public PointRepository(NpgsqlDataSource dataSource)
        {
            _dataSource = dataSource;
        }

        public List<MyGeometry> GetAllFromDb()
        {
            var result = new List<MyGeometry>();
            using var conn = _dataSource.OpenConnection();
            using var cmd = new NpgsqlCommand("SELECT id, name, wkt FROM points", conn);
            using var reader = cmd.ExecuteReader();
            while (reader.Read())
            {
                result.Add(new MyGeometry
                {
                    Id = reader.GetInt32(0),
                    Name = reader.GetString(1),
                    WKT = reader.GetFieldValue<Geometry>(2)
                });
            }
            return result;
        }
        public List<MyGeometry> GetPagedFromDb(int page, int pageSize, out int totalCount)
        {
            var all = GetAllFromDb(); // tüm veriyi çekiyorsun
            totalCount = all.Count;

            return all.Skip((page - 1) * pageSize)
                      .Take(pageSize)
                      .ToList();
        }

        public MyGeometry GetByIdFromDb(int id)
        {
            using var conn = _dataSource.OpenConnection();
            using var cmd = new NpgsqlCommand("SELECT id, name, wkt FROM points WHERE id=@id", conn);
            cmd.Parameters.AddWithValue("id", id);

            using var reader = cmd.ExecuteReader();
            if (reader.Read())
            {
                return new MyGeometry
                {
                    Id = reader.GetInt32(0),
                    Name = reader.GetString(1),
                    WKT = reader.GetFieldValue<Geometry>(2)
                };
            }
            return null;
        }

        public MyGeometry AddToDb(MyGeometry p)
        {
            using var conn = _dataSource.OpenConnection();
            using var cmd = new NpgsqlCommand(
                "INSERT INTO points(name, wkt) VALUES (@n, @g) RETURNING id", conn);

            cmd.Parameters.AddWithValue("n", p.Name);

            var param = cmd.Parameters.Add("g", NpgsqlDbType.Geometry);
            param.Value = p.WKT;

            var id = (int)cmd.ExecuteScalar();
            p.Id = id;
            return p;
        }

        public MyGeometry UpdateInDb(int id, MyGeometry p)
        {
            using var conn = _dataSource.OpenConnection();
            using var cmd = new NpgsqlCommand(
                "UPDATE points SET name=@n, wkt=@g WHERE id=@id RETURNING id, name, wkt", conn);

            cmd.Parameters.AddWithValue("id", id);
            cmd.Parameters.AddWithValue("n", p.Name);

            var param = cmd.Parameters.Add("g", NpgsqlDbType.Geometry);
            param.Value = p.WKT;

            using var reader = cmd.ExecuteReader();
            if (reader.Read())
            {
                return new MyGeometry
                {
                    Id = reader.GetInt32(0),
                    Name = reader.GetString(1),
                    WKT = reader.GetFieldValue<Geometry>(2)
                };
            }
            return null;
        }

        public MyGeometry DeleteFromDb(int id)
        {
            using var conn = _dataSource.OpenConnection();
            using var cmd = new NpgsqlCommand(
                "DELETE FROM points WHERE id=@id RETURNING id, name, wkt", conn);

            cmd.Parameters.AddWithValue("id", id);

            using var reader = cmd.ExecuteReader();
            if (reader.Read())
            {
                return new MyGeometry
                {
                    Id = reader.GetInt32(0),
                    Name = reader.GetString(1),
                    WKT = reader.GetFieldValue<Geometry>(2)
                };
            }
            return null;
        }
        public List<MyGeometry> AddRangeToDb(List<MyGeometry> points)
        {
            var added = new List<MyGeometry>();
            using var conn = _dataSource.OpenConnection();

            foreach (var p in points)
            {
                using var cmd = new NpgsqlCommand(
                    "INSERT INTO points(name, wkt) VALUES (@n, @g) RETURNING id", conn);
                cmd.Parameters.AddWithValue("n", p.Name);
                cmd.Parameters.AddWithValue("g", NpgsqlTypes.NpgsqlDbType.Geometry, p.WKT);

                var id = (int)cmd.ExecuteScalar();
                p.Id = id;
                added.Add(p);
            }

            return added;
        }
    }
}
