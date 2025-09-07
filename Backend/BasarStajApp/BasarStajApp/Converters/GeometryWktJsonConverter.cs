using System.Text.Json;
using System.Text.Json.Serialization;
using NetTopologySuite.Geometries;
using NetTopologySuite.IO;

namespace BasarStajApp.Helpers
{
    public class GeometryWktJsonConverter : JsonConverter<Geometry>
    {
        private readonly WKTReader _reader;
        private readonly WKTWriter _writer = new();

        public GeometryWktJsonConverter()
        {
            
            _reader = new WKTReader(NetTopologySuite.NtsGeometryServices.Instance);
        }

        public override Geometry Read(ref Utf8JsonReader reader, Type typeToConvert, JsonSerializerOptions options)
        {
            var wkt = reader.GetString();
            return string.IsNullOrWhiteSpace(wkt) ? null : _reader.Read(wkt);
        }

        public override void Write(Utf8JsonWriter writer, Geometry value, JsonSerializerOptions options)
        {
            writer.WriteStringValue(value == null ? null : _writer.Write(value));
        }
    }

    public static class WktConverter
    {
        private static readonly WKTReader _reader = new(NetTopologySuite.NtsGeometryServices.Instance);
        private static readonly WKTWriter _writer = new();

        public static Geometry ToGeometry(string wkt)
        {
            if (string.IsNullOrWhiteSpace(wkt))
                return null;

            return _reader.Read(wkt);
        }

        public static string ToWkt(Geometry geometry)
        {
            return geometry == null ? string.Empty : _writer.Write(geometry);
        }
    }
}
