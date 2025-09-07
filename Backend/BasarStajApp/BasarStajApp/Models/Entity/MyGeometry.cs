using BasarStajApp.Helpers;
using NetTopologySuite.Geometries;
using System.Text.Json.Serialization;

namespace BasarStajApp.Models.Entity
{
    public class MyGeometry
    {
        //[JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingDefault)]
        public int Id { get; set; }
        public string Name { get; set; }

        [JsonConverter(typeof(GeometryWktJsonConverter))]
        public Geometry WKT { get; set; }
        public string ImagePaths { get; set; } // JSON string olarak kaydedeceğiz (["/uploads/img1.png"])
        public string Type { get; set; } // "A" veya "B"
        public int? ParentLineId { get; set; } // Point için -> hangi LineString’e bağlı
    }
}

//openLayers
//point interaction(kullanıcı 
//reactapp

//point çizim aracı açın