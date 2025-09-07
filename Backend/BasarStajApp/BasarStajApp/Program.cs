using BasarStajApp.Data;
using BasarStajApp.Repositories;
using BasarStajApp.Repositories.Implementations;
using BasarStajApp.Repositories.Interfaces;
using BasarStajApp.Services;
using Microsoft.EntityFrameworkCore;
using Npgsql;

var builder = WebApplication.CreateBuilder(args);

// PostgreSQL + NetTopologySuite
builder.Services.AddSingleton<NpgsqlDataSource>(sp =>
{
    var dataSourceBuilder = new NpgsqlDataSourceBuilder(
        builder.Configuration.GetConnectionString("DefaultConnection"));
    dataSourceBuilder.UseNetTopologySuite();
    return dataSourceBuilder.Build();
});

// EF Core DbContext
builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseNpgsql(
        builder.Configuration.GetConnectionString("DefaultConnection"),
        o => o.UseNetTopologySuite()
    )
);

// ?? UnitOfWork ve GenericRepo
builder.Services.AddScoped<IUnitOfWork, UnitOfWork>();




// Hangi servisi kullanmak istiyorsan burayý deðiþtir:

// builder.Services.AddScoped<IObjectService, StaticListObjectService>();

// builder.Services.AddScoped<IObjectService, ADONetObjectService>();
//builder.Services.AddScoped<PointRepository>();

builder.Services.AddScoped<IObjectService, EFObjectService>();

// Controllers + Swagger
builder.Services.AddControllers()
    .AddJsonOptions(opt =>
    {
        opt.JsonSerializerOptions.Converters.Add(new BasarStajApp.Helpers.GeometryWktJsonConverter());
    });
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowFrontend",
        policy =>
        {
            policy
                //.WithOrigins("http://localhost:5173", "http://127.0.0.1:5173")
                .AllowAnyOrigin()  
                .AllowAnyHeader()
                .AllowAnyMethod();
        });
});



var app = builder.Build();
app.UseStaticFiles(); // wwwroot içinden dosya servis eder

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}
app.UseCors("AllowFrontend");

app.MapControllers();
app.Run();

